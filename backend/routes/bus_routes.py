from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from ..database.connection import get_db
from ..database.models import Bus, Route, BusStop, Trip

router = APIRouter(prefix="/api", tags=["Buses and Routes"])

@router.get("/buses")
def get_buses(status: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(Bus)
    if status:
        query = query.filter(Bus.status == status)
    buses = query.all()
    res = []
    for b in buses:
        active_trip = db.query(Trip).filter(Trip.bus_id == b.id, Trip.status == "in_progress").first()
        res.append({
            "id": b.id,
            "bus_number": b.bus_number,
            "license_plate": b.license_plate,
            "capacity": b.capacity,
            "status": b.status,
            "current_lat": b.current_lat,
            "current_lon": b.current_lon,
            "last_updated": b.last_updated.isoformat() if b.last_updated else None,
            "active_trip_id": active_trip.id if active_trip else None,
            "route_id": active_trip.route_id if active_trip else None,
            "route_number": active_trip.route.route_number if active_trip and active_trip.route else None
        })
    return res

@router.get("/buses/{bus_id}")
def get_bus_detail(bus_id: int, db: Session = Depends(get_db)):
    bus = db.query(Bus).filter(Bus.id == bus_id).first()
    if not bus:
        raise HTTPException(status_code=404, detail="Bus not found")
    active_trip = db.query(Trip).filter(Trip.bus_id == bus.id, Trip.status == "in_progress").first()
    return {
        "id": bus.id,
        "bus_number": bus.bus_number,
        "license_plate": bus.license_plate,
        "capacity": bus.capacity,
        "status": bus.status,
        "current_lat": bus.current_lat,
        "current_lon": bus.current_lon,
        "active_trip": {
            "trip_id": active_trip.id,
            "route_name": active_trip.route.route_name if active_trip.route else None,
            "driver_name": active_trip.driver_name,
            "speed": active_trip.current_speed
        } if active_trip else None
    }

@router.get("/routes")
def get_routes(db: Session = Depends(get_db)):
    routes = db.query(Route).all()
    res = []
    for r in routes:
        stops = sorted(r.stops, key=lambda s: s.sequence_order)
        res.append({
            "id": r.id,
            "route_number": r.route_number,
            "route_name": r.route_name,
            "start_stop_name": r.start_stop_name,
            "end_stop_name": r.end_stop_name,
            "total_distance_km": r.total_distance_km,
            "stops_count": len(stops),
            "first_stop": stops[0].stop_name if stops else "",
            "last_stop": stops[-1].stop_name if stops else ""
        })
    return res

@router.get("/routes/{route_id}")
def get_route_detail(route_id: int, db: Session = Depends(get_db)):
    route = db.query(Route).filter(Route.id == route_id).first()
    if not route:
        raise HTTPException(status_code=404, detail="Route not found")
    stops = sorted(route.stops, key=lambda s: s.sequence_order)
    return {
        "id": route.id,
        "route_number": route.route_number,
        "route_name": route.route_name,
        "start_stop_name": route.start_stop_name,
        "end_stop_name": route.end_stop_name,
        "total_distance_km": route.total_distance_km,
        "stops": [
            {
                "id": s.id,
                "stop_id": s.stop_id,
                "stop_name": s.stop_name,
                "latitude": s.latitude,
                "longitude": s.longitude,
                "sequence_order": s.sequence_order
            }
            for s in stops
        ]
    }

@router.get("/stops")
def get_all_stops(limit: int = 250, db: Session = Depends(get_db)):
    stops = db.query(BusStop).limit(limit).all()
    return [
        {
            "id": s.id,
            "stop_id": s.stop_id,
            "stop_name": s.stop_name,
            "latitude": s.latitude,
            "longitude": s.longitude,
            "route_id": s.route_id,
            "sequence_order": s.sequence_order
        }
        for s in stops
    ]
