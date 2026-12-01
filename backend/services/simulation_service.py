import asyncio
import time
from datetime import datetime
from sqlalchemy.orm import Session
from ..database.connection import SessionLocal
from ..database.models import Trip, Bus, BusStop, Route, GPSLocation, ETAPrediction
from .eta_inference_service import eta_engine

class TransitSimulationManager:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(TransitSimulationManager, cls).__new__(cls)
            cls._instance._init_manager()
        return cls._instance

    def _init_manager(self):
        self.is_running = False
        self.simulation_task = None
        self.step_counter = 0

    def step_simulation(self, db: Session):
        """
        Advances all active trips by one simulation step:
        1. Moves bus towards next stop
        2. Records GPS location
        3. Invokes AI model to predict arrival time to upcoming stops
        """
        active_trips = db.query(Trip).filter(Trip.status == "in_progress").all()
        updates = []

        for trip in active_trips:
            bus = db.query(Bus).filter(Bus.id == trip.bus_id).first()
            route = db.query(Route).filter(Route.id == trip.route_id).first()
            if not bus or not route or not route.stops:
                continue

            stops = sorted(route.stops, key=lambda s: s.sequence_order)
            num_stops = len(stops)
            current_idx = trip.current_stop_idx

            if current_idx >= num_stops - 1:
                # Loop back or complete trip
                trip.current_stop_idx = 0
                current_idx = 0

            from_stop = stops[current_idx]
            to_stop = stops[min(current_idx + 1, num_stops - 1)]

            # Move interpolated position (10% increments between stops per tick)
            progress = ((self.step_counter % 10) + 1) / 10.0
            cur_lat = from_stop.latitude + (to_stop.latitude - from_stop.latitude) * progress
            cur_lon = from_stop.longitude + (to_stop.longitude - from_stop.longitude) * progress

            # Update bus & trip state
            trip.current_lat = cur_lat
            trip.current_lon = cur_lon
            trip.current_speed = round(22.0 + (hash(str(cur_lat)) % 15), 1) # realistic urban speed variation
            bus.current_lat = cur_lat
            bus.current_lon = cur_lon
            bus.last_updated = datetime.utcnow()

            # Record GPS Location
            gps_rec = GPSLocation(
                trip_id=trip.id,
                bus_id=bus.id,
                latitude=cur_lat,
                longitude=cur_lon,
                speed=trip.current_speed,
                heading=90.0,
                timestamp=datetime.utcnow()
            )
            db.add(gps_rec)

            # AI ETA Prediction to Next Stop
            pred_data = eta_engine.predict_eta(
                start_stop_id=from_stop.stop_id,
                end_stop_id=to_stop.stop_id,
                current_lat=cur_lat,
                current_lon=cur_lon,
                speed_kmh=trip.current_speed
            )

            eta_rec = ETAPrediction(
                trip_id=trip.id,
                bus_id=bus.id,
                target_stop_id=to_stop.stop_id,
                target_stop_name=to_stop.stop_name,
                predicted_eta_min=pred_data['predicted_eta_min'],
                predicted_arrival_time=datetime.utcnow(),
                delay_min=pred_data['delay_min'],
                model_name=pred_data['model_used'],
                confidence_score=pred_data['confidence_score']
            )
            db.add(eta_rec)

            # If arrived at target stop, increment index
            if progress >= 1.0:
                trip.current_stop_idx = (current_idx + 1) % num_stops

            updates.append({
                "trip_id": trip.id,
                "bus_number": bus.bus_number,
                "route_number": route.route_number,
                "current_lat": cur_lat,
                "current_lon": cur_lon,
                "speed_kmh": trip.current_speed,
                "next_stop": to_stop.stop_name,
                "ai_predicted_eta_min": pred_data['predicted_eta_min'],
                "model_used": pred_data['model_used'],
                "delay_min": pred_data['delay_min']
            })

        self.step_counter += 1
        db.commit()
        return updates

simulation_manager = TransitSimulationManager()
