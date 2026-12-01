import os
import sys
import json
import hashlib
from datetime import datetime
import pandas as pd

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
from backend.database.connection import engine, SessionLocal, Base
from backend.database.models import User, Bus, Route, BusStop, Trip, ModelEvaluation, GPSLocation, ETAPrediction

DATASET_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "dataset"))
RESULTS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "results"))

def hash_pw(pw: str) -> str:
    return hashlib.sha256(pw.encode('utf-8')).hexdigest()

def seed_database():
    print("Creating all database tables...")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    # 1. Seed Users
    if db.query(User).count() == 0:
        print("Seeding initial users...")
        users = [
            User(username="passenger", email="passenger@transit.org", hashed_password=hash_pw("pass123"), role="passenger"),
            User(username="driver", email="driver@transit.org", hashed_password=hash_pw("driver123"), role="driver"),
            User(username="admin", email="admin@transit.org", hashed_password=hash_pw("admin123"), role="admin"),
        ]
        db.add_all(users)
        db.commit()

    # 2. Seed Buses
    if db.query(Bus).count() == 0:
        print("Seeding bus fleet...")
        buses = [
            Bus(bus_number="BUS-101", license_plate="KZ 842 AA 01", capacity=65, status="active", current_lat=51.1851, current_lon=71.3528),
            Bus(bus_number="BUS-102", license_plate="KZ 319 AB 01", capacity=65, status="active", current_lat=51.1720, current_lon=71.4110),
            Bus(bus_number="BUS-103", license_plate="KZ 905 AC 01", capacity=70, status="active", current_lat=51.1440, current_lon=71.4320),
            Bus(bus_number="BUS-104", license_plate="KZ 478 AD 01", capacity=60, status="active", current_lat=51.1310, current_lon=71.4230),
            Bus(bus_number="BUS-105", license_plate="KZ 621 AE 01", capacity=65, status="inactive", current_lat=51.1200, current_lon=71.4500),
            Bus(bus_number="BUS-106", license_plate="KZ 753 AF 01", capacity=75, status="active", current_lat=51.1550, current_lon=71.4400),
        ]
        db.add_all(buses)
        db.commit()

    # 3. Seed Routes and Stops from GTFS
    if db.query(Route).count() == 0:
        print("Seeding routes and bus stops from GTFS data...")
        stops_file = os.path.join(DATASET_ROOT, "gtfs_data", "gtfs_data", "stops.txt")
        stops_df = pd.read_csv(stops_file, sep='\t', encoding='utf-8', encoding_errors='replace')

        # Create 4 realistic routes using actual bus stops
        route_configs = [
            {"number": "Line 10", "name": "Airport - City Center - Railway Station", "dist": 18.4, "stop_slice": slice(0, 16)},
            {"number": "Line 12", "name": "Baiterek Tower - Khan Shatyr - Saryarka", "dist": 14.2, "stop_slice": slice(16, 32)},
            {"number": "Line 46", "name": "Mangilik El Avenue - EXPO Boulevard - Nurly Zhol", "dist": 16.8, "stop_slice": slice(32, 48)},
            {"number": "Line 53", "name": "Turan Avenue - National Museum - Presidential Park", "dist": 12.6, "stop_slice": slice(48, 64)},
        ]

        for cfg in route_configs:
            sub_stops = stops_df.iloc[cfg["stop_slice"]]
            first_name = str(sub_stops.iloc[0]['stop_name'])
            last_name = str(sub_stops.iloc[-1]['stop_name'])

            route = Route(
                route_number=cfg["number"],
                route_name=cfg["name"],
                start_stop_name=first_name,
                end_stop_name=last_name,
                total_distance_km=cfg["dist"]
            )
            db.add(route)
            db.commit()
            db.refresh(route)

            # Add Stops
            for idx, (_, s_row) in enumerate(sub_stops.iterrows()):
                stop = BusStop(
                    stop_id=str(s_row['stop_id']),
                    stop_name=str(s_row['stop_name']),
                    latitude=float(s_row['stop_lat']),
                    longitude=float(s_row['stop_lon']),
                    sequence_order=idx,
                    route_id=route.id
                )
                db.add(stop)
            db.commit()

    # 4. Seed Active Trips
    if db.query(Trip).count() == 0:
        print("Seeding initial trips...")
        buses = db.query(Bus).filter(Bus.status == "active").all()
        routes = db.query(Route).all()

        for i, b in enumerate(buses[:4]):
            r = routes[i % len(routes)]
            first_stop = r.stops[0] if r.stops else None
            trip = Trip(
                bus_id=b.id,
                route_id=r.id,
                driver_name=f"Driver #{i+1} - Transit Operations",
                status="in_progress",
                start_time=datetime.utcnow(),
                current_stop_idx=1,
                current_lat=first_stop.latitude if first_stop else 51.185,
                current_lon=first_stop.longitude if first_stop else 71.352,
                current_speed=28.5
            )
            db.add(trip)
            db.commit()
            db.refresh(trip)

            # Add an initial GPS location
            gps = GPSLocation(
                trip_id=trip.id,
                bus_id=b.id,
                latitude=trip.current_lat,
                longitude=trip.current_lon,
                speed=trip.current_speed,
                heading=90.0,
                timestamp=datetime.utcnow()
            )
            db.add(gps)

            # Add an initial ETA prediction
            if len(r.stops) > 1:
                next_stop = r.stops[1]
                eta = ETAPrediction(
                    trip_id=trip.id,
                    bus_id=b.id,
                    target_stop_id=next_stop.stop_id,
                    target_stop_name=next_stop.stop_name,
                    predicted_eta_min=2.4,
                    predicted_arrival_time=datetime.utcnow(),
                    delay_min=0.3,
                    model_name="ST-GNN with Temporal Attention (Proposed)",
                    confidence_score=0.94
                )
                db.add(eta)
            db.commit()

    # 5. Seed Model Evaluations
    if db.query(ModelEvaluation).count() == 0:
        print("Seeding model evaluation results from benchmark...")
        metrics_file = os.path.join(RESULTS_DIR, "model_metrics.json")
        if os.path.exists(metrics_file):
            with open(metrics_file, 'r') as f:
                metrics_data = json.load(f)
            for m_name, m_vals in metrics_data.items():
                eval_row = ModelEvaluation(
                    model_name=m_name,
                    mae=m_vals['MAE'],
                    rmse=m_vals['RMSE'],
                    mape=m_vals['MAPE'],
                    training_time_s=m_vals['Training_Time_s'],
                    inference_ms=m_vals['Inference_ms'],
                    improvement_pct=m_vals['Improvement_Pct'],
                    is_proposed=("Proposed" in m_name)
                )
                db.add(eval_row)
            db.commit()

    db.close()
    print("[SUCCESS] Database seeded successfully!")

if __name__ == "__main__":
    seed_database()
