from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text, Boolean
from sqlalchemy.orm import relationship
from .connection import Base

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    email = Column(String(100), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(20), default="passenger") # passenger, driver, admin
    created_at = Column(DateTime, default=datetime.utcnow)

class Bus(Base):
    __tablename__ = "buses"
    id = Column(Integer, primary_key=True, index=True)
    bus_number = Column(String(30), unique=True, index=True, nullable=False)
    license_plate = Column(String(30), nullable=False)
    capacity = Column(Integer, default=50)
    status = Column(String(20), default="active") # active, inactive, maintenance
    current_lat = Column(Float, nullable=True)
    current_lon = Column(Float, nullable=True)
    last_updated = Column(DateTime, default=datetime.utcnow)

    trips = relationship("Trip", back_populates="bus")

class Route(Base):
    __tablename__ = "routes"
    id = Column(Integer, primary_key=True, index=True)
    route_number = Column(String(30), unique=True, index=True, nullable=False)
    route_name = Column(String(120), nullable=False)
    start_stop_name = Column(String(120), nullable=False)
    end_stop_name = Column(String(120), nullable=False)
    total_distance_km = Column(Float, default=0.0)

    stops = relationship("BusStop", back_populates="route", order_by="BusStop.sequence_order")
    trips = relationship("Trip", back_populates="route")

class BusStop(Base):
    __tablename__ = "bus_stops"
    id = Column(Integer, primary_key=True, index=True)
    stop_id = Column(String(60), index=True, nullable=False)
    stop_name = Column(String(120), nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    sequence_order = Column(Integer, default=0)
    route_id = Column(Integer, ForeignKey("routes.id"), nullable=True)

    route = relationship("Route", back_populates="stops")

class Trip(Base):
    __tablename__ = "trips"
    id = Column(Integer, primary_key=True, index=True)
    bus_id = Column(Integer, ForeignKey("buses.id"), nullable=False)
    route_id = Column(Integer, ForeignKey("routes.id"), nullable=False)
    driver_name = Column(String(80), default="Assigned Driver")
    status = Column(String(20), default="in_progress") # scheduled, in_progress, completed, cancelled
    start_time = Column(DateTime, default=datetime.utcnow)
    end_time = Column(DateTime, nullable=True)
    current_stop_idx = Column(Integer, default=0)
    current_lat = Column(Float, nullable=True)
    current_lon = Column(Float, nullable=True)
    current_speed = Column(Float, default=25.0)

    bus = relationship("Bus", back_populates="trips")
    route = relationship("Route", back_populates="trips")
    gps_locations = relationship("GPSLocation", back_populates="trip")
    eta_predictions = relationship("ETAPrediction", back_populates="trip")

class GPSLocation(Base):
    __tablename__ = "gps_locations"
    id = Column(Integer, primary_key=True, index=True)
    trip_id = Column(Integer, ForeignKey("trips.id"), nullable=False)
    bus_id = Column(Integer, ForeignKey("buses.id"), nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    speed = Column(Float, default=0.0)
    heading = Column(Float, default=0.0)
    timestamp = Column(DateTime, default=datetime.utcnow)

    trip = relationship("Trip", back_populates="gps_locations")

class ETAPrediction(Base):
    __tablename__ = "eta_predictions"
    id = Column(Integer, primary_key=True, index=True)
    trip_id = Column(Integer, ForeignKey("trips.id"), nullable=False)
    bus_id = Column(Integer, ForeignKey("buses.id"), nullable=False)
    target_stop_id = Column(String(60), nullable=False)
    target_stop_name = Column(String(120), nullable=False)
    predicted_eta_min = Column(Float, nullable=False)
    predicted_arrival_time = Column(DateTime, nullable=False)
    delay_min = Column(Float, default=0.0)
    model_name = Column(String(60), default="ST-GNN with Temporal Attention")
    confidence_score = Column(Float, default=0.92)
    timestamp = Column(DateTime, default=datetime.utcnow)

    trip = relationship("Trip", back_populates="eta_predictions")

class ModelEvaluation(Base):
    __tablename__ = "model_evaluations"
    id = Column(Integer, primary_key=True, index=True)
    model_name = Column(String(60), unique=True, nullable=False)
    mae = Column(Float, nullable=False)
    rmse = Column(Float, nullable=False)
    mape = Column(Float, nullable=False)
    training_time_s = Column(Float, default=0.0)
    inference_ms = Column(Float, default=0.0)
    improvement_pct = Column(Float, default=0.0)
    is_proposed = Column(Boolean, default=False)
    evaluated_at = Column(DateTime, default=datetime.utcnow)

class LiveGPSDemoLog(Base):
    """
    Stores real smartphone GPS telemetry for the LIVEGPS DEMO (bike demo: Virudhunagar to Sivakasi).
    Kept strictly separate from simulated bus GPS and ST-GNN-TA bus ETA benchmarks.
    """
    __tablename__ = "live_gps_demo_logs"
    id = Column(Integer, primary_key=True, index=True)
    device_label = Column(String(60), default="LIVEGPS DEMO")
    route_label = Column(String(120), default="Virudhunagar to Sivakasi, Tamil Nadu, India")
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    speed_kmh = Column(Float, default=0.0)
    heading = Column(Float, nullable=True)
    accuracy_m = Column(Float, nullable=True)
    is_active = Column(Boolean, default=True)
    client_timestamp = Column(String(64), nullable=True)
    received_at = Column(DateTime, default=datetime.utcnow)
