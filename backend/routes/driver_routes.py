from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from datetime import datetime
from typing import Optional
from ..database.connection import get_db
from ..database.models import Trip, Bus, Route, BusStop, GPSLocation, ETAPrediction
from ..services.eta_inference_service import eta_engine

router = APIRouter(prefix="/api/driver", tags=["Driver Management"])

class StartTripRequest(BaseModel):
    bus_id: int
    route_id: int
    driver_name: str = "Driver Express"

class EndTripRequest(BaseModel):
    trip_id: int

class GPSUpdateRequest(BaseModel):
    trip_id: int
    latitude: float
    longitude: float
    speed: float = 25.0
    heading: float = 0.0

@router.post("/trip/start")
def start_trip(req: StartTripRequest, db: Session = Depends(get_db)):
    bus = db.query(Bus).filter(Bus.id == req.bus_id).first()
    route = db.query(Route).filter(Route.id == req.route_id).first()
    if not bus or not route:
        raise HTTPException(status_code=404, detail="Bus or Route not found")

    # End any prior active trip for this bus
    existing_active = db.query(Trip).filter(Trip.bus_id == bus.id, Trip.status == "in_progress").all()
    for t in existing_active:
        t.status = "completed"
        t.end_time = datetime.utcnow()

    # Get first stop coordinates
    first_stop = sorted(route.stops, key=lambda s: s.sequence_order)[0] if route.stops else None
    start_lat = first_stop.latitude if first_stop else 51.185
    start_lon = first_stop.longitude if first_stop else 71.352

    trip = Trip(
        bus_id=bus.id,
        route_id=route.id,
        driver_name=req.driver_name,
        status="in_progress",
        start_time=datetime.utcnow(),
        current_stop_idx=0,
        current_lat=start_lat,
        current_lon=start_lon,
        current_speed=0.0
    )
    db.add(trip)
    bus.status = "active"
    bus.current_lat = start_lat
    bus.current_lon = start_lon
    bus.last_updated = datetime.utcnow()
    db.commit()
    db.refresh(trip)

    return {
        "success": True,
        "message": "Trip successfully started",
        "trip": {
            "id": trip.id,
            "bus_number": bus.bus_number,
            "route_name": route.route_name,
            "start_time": trip.start_time.isoformat(),
            "first_stop": first_stop.stop_name if first_stop else "Origin"
        }
    }

@router.post("/trip/end")
def end_trip(req: EndTripRequest, db: Session = Depends(get_db)):
    trip = db.query(Trip).filter(Trip.id == req.trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    trip.status = "completed"
    trip.end_time = datetime.utcnow()
    db.commit()
    return {"success": True, "message": "Trip ended successfully"}

@router.post("/gps/update")
def update_gps_location(req: GPSUpdateRequest, db: Session = Depends(get_db)):
    trip = db.query(Trip).filter(Trip.id == req.trip_id).first()
    if not trip or trip.status != "in_progress":
        raise HTTPException(status_code=400, detail="Active trip not found")

    bus = db.query(Bus).filter(Bus.id == trip.bus_id).first()
    route = db.query(Route).filter(Route.id == trip.route_id).first()

    # Update positions
    trip.current_lat = req.latitude
    trip.current_lon = req.longitude
    trip.current_speed = req.speed
    if bus:
        bus.current_lat = req.latitude
        bus.current_lon = req.longitude
        bus.last_updated = datetime.utcnow()

    # Save GPS log
    gps_log = GPSLocation(
        trip_id=trip.id,
        bus_id=trip.bus_id,
        latitude=req.latitude,
        longitude=req.longitude,
        speed=req.speed,
        heading=req.heading,
        timestamp=datetime.utcnow()
    )
    db.add(gps_log)

    # Next stop info
    stops = sorted(route.stops, key=lambda s: s.sequence_order) if route else []
    cur_idx = trip.current_stop_idx
    next_idx = min(cur_idx + 1, len(stops) - 1) if stops else 0
    cur_stop = stops[cur_idx] if stops else None
    next_stop = stops[next_idx] if stops else None

    # Predict ETA
    pred = eta_engine.predict_eta(
        start_stop_id=cur_stop.stop_id if cur_stop else "0",
        end_stop_id=next_stop.stop_id if next_stop else "1",
        current_lat=req.latitude,
        current_lon=req.longitude,
        speed_kmh=req.speed
    )

    if next_stop:
        eta_rec = ETAPrediction(
            trip_id=trip.id,
            bus_id=trip.bus_id,
            target_stop_id=next_stop.stop_id,
            target_stop_name=next_stop.stop_name,
            predicted_eta_min=pred['predicted_eta_min'],
            predicted_arrival_time=datetime.utcnow(),
            delay_min=pred['delay_min'],
            model_name=pred['model_used'],
            confidence_score=pred['confidence_score']
        )
        db.add(eta_rec)

    db.commit()

    return {
        "success": True,
        "trip_id": trip.id,
        "current_location": {"lat": req.latitude, "lon": req.longitude},
        "speed_kmh": req.speed,
        "current_stop": cur_stop.stop_name if cur_stop else "In Transit",
        "next_stop": next_stop.stop_name if next_stop else "Terminus",
        "prediction": pred
    }

@router.get("/trip/status")
def get_driver_trip_status(trip_id: Optional[int] = None, bus_id: Optional[int] = None, db: Session = Depends(get_db)):
    query = db.query(Trip).filter(Trip.status == "in_progress")
    if trip_id:
        query = query.filter(Trip.id == trip_id)
    elif bus_id:
        query = query.filter(Trip.bus_id == bus_id)
    trip = query.first()

    if not trip:
        return {"active": False, "message": "No active trip currently assigned."}

    route = db.query(Route).filter(Route.id == trip.route_id).first()
    stops = sorted(route.stops, key=lambda s: s.sequence_order) if route else []
    cur_idx = trip.current_stop_idx
    next_idx = min(cur_idx + 1, len(stops) - 1) if stops else 0

    cur_stop = stops[cur_idx] if stops else None
    next_stop = stops[next_idx] if stops else None

    # Predict ETA
    pred = eta_engine.predict_eta(
        start_stop_id=cur_stop.stop_id if cur_stop else "0",
        end_stop_id=next_stop.stop_id if next_stop else "1",
        current_lat=trip.current_lat,
        current_lon=trip.current_lon,
        speed_kmh=trip.current_speed or 25.0
    )

    return {
        "active": True,
        "trip_id": trip.id,
        "bus_id": trip.bus_id,
        "route_id": trip.route_id,
        "route_name": route.route_name if route else "Assigned Route",
        "route_number": route.route_number if route else "N/A",
        "current_stop_idx": cur_idx,
        "total_stops": len(stops),
        "current_stop": cur_stop.stop_name if cur_stop else "Origin",
        "next_stop": next_stop.stop_name if next_stop else "Next Terminal",
        "current_lat": trip.current_lat,
        "current_lon": trip.current_lon,
        "current_speed": trip.current_speed,
        "prediction": pred,
        "stops_remaining": [s.stop_name for s in stops[cur_idx:]]
    }
