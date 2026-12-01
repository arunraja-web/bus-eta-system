from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import Optional, List
from datetime import datetime
from ..database.connection import get_db
from ..database.models import Trip, Bus, Route, BusStop, ETAPrediction
from ..services.eta_inference_service import eta_engine
from ..services.simulation_service import simulation_manager

router = APIRouter(prefix="/api", tags=["Live Tracking and Predictions"])

class PredictETARequest(BaseModel):
    start_stop_id: str
    end_stop_id: str
    current_lat: Optional[float] = None
    current_lon: Optional[float] = None
    speed_kmh: Optional[float] = 25.0

@router.post("/predict/eta")
def predict_eta_endpoint(req: PredictETARequest):
    """
    On-demand ETA prediction using trained ST-GNN with Temporal Attention model.
    Falls back gracefully to baseline if model is unavailable.
    """
    pred = eta_engine.predict_eta(
        start_stop_id=req.start_stop_id,
        end_stop_id=req.end_stop_id,
        current_lat=req.current_lat,
        current_lon=req.current_lon,
        speed_kmh=req.speed_kmh or 25.0
    )
    return pred

@router.get("/live/tracking")
def get_live_tracking_data(db: Session = Depends(get_db)):
    """
    Returns live tracking feed for all active buses:
    - Real-time coordinates
    - Route itinerary
    - Current and upcoming stops
    - Real-time ST-GNN predicted ETA and delay
    """
    active_trips = db.query(Trip).filter(Trip.status == "in_progress").all()
    feed = []

    for trip in active_trips:
        bus = db.query(Bus).filter(Bus.id == trip.bus_id).first()
        route = db.query(Route).filter(Route.id == trip.route_id).first()
        if not bus or not route:
            continue

        stops = sorted(route.stops, key=lambda s: s.sequence_order)
        cur_idx = trip.current_stop_idx
        cur_stop = stops[cur_idx] if 0 <= cur_idx < len(stops) else None
        next_idx = min(cur_idx + 1, len(stops) - 1) if stops else 0
        next_stop = stops[next_idx] if 0 <= next_idx < len(stops) else None

        # Predict next stop ETA
        pred = eta_engine.predict_eta(
            start_stop_id=cur_stop.stop_id if cur_stop else "0",
            end_stop_id=next_stop.stop_id if next_stop else "1",
            current_lat=trip.current_lat or bus.current_lat,
            current_lon=trip.current_lon or bus.current_lon,
            speed_kmh=trip.current_speed or 25.0
        )

        # Stop-by-stop upcoming ETAs
        upcoming_etas = []
        cumulative_min = pred['predicted_eta_min']
        for i in range(next_idx, min(next_idx + 5, len(stops))):
            s = stops[i]
            if i > next_idx:
                prev_s = stops[i - 1]
                p_seg = eta_engine.predict_eta(start_stop_id=prev_s.stop_id, end_stop_id=s.stop_id)
                cumulative_min += p_seg['predicted_eta_min']
            upcoming_etas.append({
                "stop_id": s.stop_id,
                "stop_name": s.stop_name,
                "lat": s.latitude,
                "lon": s.longitude,
                "eta_minutes": round(cumulative_min, 1)
            })

        feed.append({
            "trip_id": trip.id,
            "bus_id": bus.id,
            "bus_number": bus.bus_number,
            "license_plate": bus.license_plate,
            "route_id": route.id,
            "route_number": route.route_number,
            "route_name": route.route_name,
            "latitude": trip.current_lat or bus.current_lat or 51.185,
            "longitude": trip.current_lon or bus.current_lon or 71.352,
            "speed_kmh": trip.current_speed,
            "current_stop_idx": cur_idx,
            "current_stop_name": cur_stop.stop_name if cur_stop else "En Route",
            "next_stop_name": next_stop.stop_name if next_stop else "Terminus",
            "next_stop_eta_min": pred['predicted_eta_min'],
            "delay_min": pred['delay_min'],
            "estimated_arrival_time": pred['predicted_arrival_time'],
            "model_used": pred['model_used'],
            "confidence": pred['confidence_score'],
            "upcoming_stops": upcoming_etas
        })

    return {
        "timestamp": datetime.utcnow().isoformat(),
        "total_active_buses": len(feed),
        "buses": feed
    }

@router.post("/simulation/step")
def trigger_simulation_step(db: Session = Depends(get_db)):
    """
    Manually advances the simulation by 1 step
    """
    updates = simulation_manager.step_simulation(db)
    return {
        "success": True,
        "step": simulation_manager.step_counter,
        "active_updates": len(updates),
        "details": updates
    }
