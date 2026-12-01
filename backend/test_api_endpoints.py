import sys
import os
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from fastapi.testclient import TestClient
from backend.app.main import app

def run_api_tests():
    print("="*60)
    print("RUNNING END-TO-END REST API VERIFICATION TESTS")
    print("="*60)

    from backend.database.connection import Base, engine
    Base.metadata.create_all(bind=engine)
    client = TestClient(app)

    # 1. Health & Root
    print("\n1. Testing Root & Health Check...")
    res = client.get("/")
    assert res.status_code == 200, f"Root failed: {res.text}"
    print(f"   Root OK: {res.json()['system']}")

    res = client.get("/api/health")
    assert res.status_code == 200, f"Health check failed: {res.text}"
    data = res.json()
    print(f"   Health Check OK: Model Loaded={data['ai_model_loaded']} ({data['ai_model_name']})")

    # 2. Buses & Routes
    print("\n2. Testing Fleet & Routes Endpoints...")
    res = client.get("/api/buses")
    assert res.status_code == 200
    buses = res.json()
    print(f"   Fetched {len(buses)} buses. First: {buses[0]['bus_number']}")

    res = client.get("/api/routes")
    assert res.status_code == 200
    routes = res.json()
    print(f"   Fetched {len(routes)} routes. First: {routes[0]['route_name']} ({routes[0]['stops_count']} stops)")

    res = client.get(f"/api/routes/{routes[0]['id']}")
    assert res.status_code == 200
    detail = res.json()
    print(f"   Route Detail OK: {len(detail['stops'])} stops in corridor sequence.")

    # 3. Live Tracking
    print("\n3. Testing Live Tracking Telemetry Feed...")
    res = client.get("/api/live/tracking")
    assert res.status_code == 200
    tracking = res.json()
    print(f"   Live Feed OK: {tracking['total_active_buses']} active buses.")
    if tracking['buses']:
        b = tracking['buses'][0]
        print(f"   Bus {b['bus_number']}: Next Stop='{b['next_stop_name']}' | ETA={b['next_stop_eta_min']} min | Model={b['model_used']}")

    # 4. On-Demand ST-GNN-TA Prediction
    print("\n4. Testing On-Demand ST-GNN-TA ETA Prediction...")
    first_stop = detail['stops'][0]
    next_stop = detail['stops'][1]
    res = client.post("/api/predict/eta", json={
        "start_stop_id": first_stop["stop_id"],
        "end_stop_id": next_stop["stop_id"],
        "current_lat": first_stop["latitude"],
        "current_lon": first_stop["longitude"],
        "speed_kmh": 28.0
    })
    assert res.status_code == 200
    p = res.json()
    print(f"   Prediction OK: {p['predicted_eta_min']} min (Arrival: {p['predicted_arrival_time']}) | Model: {p['model_used']}")

    # 5. Simulation Step
    print("\n5. Testing Simulation Step Trigger...")
    res = client.post("/api/simulation/step")
    assert res.status_code == 200
    sim = res.json()
    print(f"   Simulation Step OK: Step #{sim['step']}, Updates={sim['active_updates']}")

    # 6. Model Comparison & Analytics
    print("\n6. Testing Model Comparison & Analytics Table...")
    res = client.get("/api/models/comparison")
    assert res.status_code == 200
    models = res.json()
    print(f"   Fetched {len(models)} evaluated benchmark models:")
    for m in models:
        prefix = "★ [PROPOSED]" if m['is_proposed'] else "  [BASELINE]"
        print(f"   {prefix} {m['model_name']:<42} | MAE: {m['mae']:.3f}m | RMSE: {m['rmse']:.3f}m | MAPE: {m['mape']:.1f}% | Imp: {m['improvement_pct']:+.2f}%")

    res = client.get("/api/analytics/overview")
    assert res.status_code == 200
    ov = res.json()
    print(f"\n   Overview OK: Total Buses={ov['total_buses']}, Active Trips={ov['active_trips']}, Model={ov['ai_model_name']}")

    # 7. Real Android Phone LIVEGPS DEMO Endpoints
    print("\n7. Testing LIVEGPS DEMO Endpoints (Android Phone Bike Demo)...")
    res = client.post("/api/live-gps-demo/start", json={"clear_previous": True})
    assert res.status_code == 200 and res.json()["label"] == "LIVEGPS DEMO"
    res = client.post("/api/live-gps-demo/update", json={
        "latitude": 9.5872,
        "longitude": 77.9514,
        "speed": 8.5,
        "heading": 225.0,
        "accuracy": 12.0,
        "timestamp": "2026-12-01T12:00:00Z"
    })
    assert res.status_code == 200 and res.json()["point"]["speed_kmh"] == 30.6
    res = client.get("/api/live-gps-demo/latest")
    assert res.status_code == 200 and res.json()["total_points"] == 1
    print(f"   LIVEGPS DEMO OK: Label={res.json()['label']} | Coords=({res.json()['latest_point']['latitude']}, {res.json()['latest_point']['longitude']}) | Speed={res.json()['latest_point']['speed_kmh']} km/h")
    # Clean up test point so no synthetic/test coordinates remain in LIVEGPS DEMO table
    client.post("/api/live-gps-demo/start", json={"clear_previous": True})
    client.post("/api/live-gps-demo/stop")

    print("\n" + "="*60)
    print("ALL API ENDPOINT VERIFICATIONS PASSED SUCCESSFULLY (100%)")
    print("="*60)

if __name__ == "__main__":
    run_api_tests()
