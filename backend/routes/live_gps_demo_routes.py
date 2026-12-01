from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..database.connection import get_db
from ..database.models import LiveGPSDemoLog

router = APIRouter(prefix="/api/live-gps-demo", tags=["Live Android GPS Demo"])

# In-memory session flag (also persisted via LiveGPSDemoLog.is_active)
_demo_session_active = False


class LiveGPSDemoUpdateRequest(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    speed: Optional[float] = Field(0.0, ge=0.0)       # m/s or km/h handled by speed_kmh or speed_unit
    speed_kmh: Optional[float] = Field(None, ge=0.0)
    heading: Optional[float] = Field(None, ge=0.0, le=360.0)
    accuracy: Optional[float] = Field(None, ge=0.0)
    timestamp: Optional[str] = None


class StartDemoRequest(BaseModel):
    clear_previous: bool = False


@router.post("/start")
def start_live_gps_demo(req: StartDemoRequest = StartDemoRequest(), db: Session = Depends(get_db)):
    """
    Starts a LIVEGPS DEMO tracking session for the Android phone mounted on a bike
    (Virudhunagar to Sivakasi, Tamil Nadu, India).
    """
    global _demo_session_active
    _demo_session_active = True

    if req.clear_previous:
        db.query(LiveGPSDemoLog).delete()
        db.commit()

    return {
        "success": True,
        "active": True,
        "label": "LIVEGPS DEMO",
        "route_label": "Virudhunagar to Sivakasi, Tamil Nadu, India",
        "message": "LIVEGPS DEMO session started. Ready to receive real Android GPS coordinates."
    }


@router.post("/stop")
def stop_live_gps_demo(db: Session = Depends(get_db)):
    """
    Stops the active LIVEGPS DEMO tracking session.
    """
    global _demo_session_active
    _demo_session_active = False

    db.query(LiveGPSDemoLog).filter(LiveGPSDemoLog.is_active == True).update({"is_active": False})
    db.commit()

    return {
        "success": True,
        "active": False,
        "label": "LIVEGPS DEMO",
        "message": "LIVEGPS DEMO tracking stopped."
    }


@router.post("/update")
def update_live_gps_demo(req: LiveGPSDemoUpdateRequest, db: Session = Depends(get_db)):
    """
    Receives real GPS coordinates from an Android smartphone browser (watchPosition API)
    and stores them in SQLite. Does NOT alter bus ETA model benchmarks.
    """
    global _demo_session_active
    _demo_session_active = True

    # Reject (0, 0) null-island coordinates
    if req.latitude == 0.0 and req.longitude == 0.0:
        raise HTTPException(status_code=400, detail="Invalid GPS coordinates (0, 0).")

    # Geolocation API returns speed in m/s; convert to km/h if speed_kmh not explicitly provided
    if req.speed_kmh is not None:
        computed_speed_kmh = round(req.speed_kmh, 2)
    else:
        computed_speed_kmh = round((req.speed or 0.0) * 3.6, 2)

    record = LiveGPSDemoLog(
        device_label="LIVEGPS DEMO",
        route_label="Virudhunagar to Sivakasi, Tamil Nadu, India",
        latitude=req.latitude,
        longitude=req.longitude,
        speed_kmh=computed_speed_kmh,
        heading=req.heading,
        accuracy_m=req.accuracy,
        is_active=True,
        client_timestamp=req.timestamp or datetime.utcnow().isoformat(),
        received_at=datetime.utcnow()
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return {
        "success": True,
        "label": "LIVEGPS DEMO",
        "point": {
            "id": record.id,
            "latitude": record.latitude,
            "longitude": record.longitude,
            "speed_kmh": record.speed_kmh,
            "heading": record.heading,
            "accuracy_m": record.accuracy_m,
            "client_timestamp": record.client_timestamp,
            "received_at": record.received_at.isoformat()
        }
    }


@router.get("/latest")
def get_latest_live_gps_demo(trail_limit: int = 100, db: Session = Depends(get_db)):
    """
    Returns the latest real Android GPS point and recent actual trail points for the map.
    Never generates fake coordinates.
    """
    latest = db.query(LiveGPSDemoLog).order_by(LiveGPSDemoLog.id.desc()).first()
    trail_rows = (
        db.query(LiveGPSDemoLog)
        .order_by(LiveGPSDemoLog.id.desc())
        .limit(trail_limit)
        .all()
    )
    # Reverse to chronological order for polyline rendering
    trail_rows = list(reversed(trail_rows))
    total_points = db.query(LiveGPSDemoLog).count()

    is_active = _demo_session_active or (latest.is_active if latest else False)

    return {
        "active": is_active,
        "label": "LIVEGPS DEMO",
        "route_label": "Virudhunagar to Sivakasi, Tamil Nadu, India",
        "disclaimer": "Real Android smartphone GPS on bike for live demonstration only (not a real bus & not used in ST-GNN bus ETA accuracy metrics).",
        "total_points": total_points,
        "latest_point": {
            "id": latest.id,
            "latitude": latest.latitude,
            "longitude": latest.longitude,
            "speed_kmh": latest.speed_kmh,
            "heading": latest.heading,
            "accuracy_m": latest.accuracy_m,
            "client_timestamp": latest.client_timestamp,
            "received_at": latest.received_at.isoformat()
        } if latest else None,
        "trail": [
            {
                "latitude": r.latitude,
                "longitude": r.longitude,
                "accuracy_m": r.accuracy_m,
                "received_at": r.received_at.isoformat()
            }
            for r in trail_rows
        ]
    }
