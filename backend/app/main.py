import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager

from ..database.connection import engine, Base
from ..database.seed_data import seed_database
from ..routes.auth_routes import router as auth_router
from ..routes.bus_routes import router as bus_router
from ..routes.driver_routes import router as driver_router
from ..routes.prediction_routes import router as prediction_router
from ..routes.analytics_routes import router as analytics_router
from ..routes.live_gps_demo_routes import router as live_gps_demo_router
from ..services.eta_inference_service import eta_engine

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: ensure tables and seed data exist
    Base.metadata.create_all(bind=engine)
    seed_database()
    # Trigger inference engine warmup
    eta_engine._load_resources()
    print("[SYSTEM READY] AI-Driven Bus Tracking & ETA Prediction Backend Active.")
    yield
    print("[SYSTEM SHUTDOWN] Backend Stopped.")

app = FastAPI(
    title="AI-Driven Bus Tracking and ETA Prediction System",
    description="Research-grade Intelligent Transportation System using Spatio-Temporal Graph Neural Networks with Temporal Attention",
    version="2.0.0",
    lifespan=lifespan
)

# Enable CORS for frontend Vite server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount Results directory for static access to generated research evaluation charts
RESULTS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "results"))
if os.path.exists(RESULTS_DIR):
    app.mount("/results", StaticFiles(directory=RESULTS_DIR), name="results")

# Register Routers
app.include_router(auth_router)
app.include_router(bus_router)
app.include_router(driver_router)
app.include_router(prediction_router)
app.include_router(analytics_router)
app.include_router(live_gps_demo_router)

@app.get("/")
def root():
    return {
        "system": "AI-Driven Bus Tracking and ETA Prediction System",
        "architecture": "Spatio-Temporal Graph Neural Network with Temporal Attention (ST-GNN-TA)",
        "status": "online",
        "version": "2.0.0",
        "api_docs": "/docs"
    }

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "ai_model_loaded": eta_engine.model is not None,
        "ai_model_name": "Proposed ST-GNN with Temporal Attention" if eta_engine.model is not None else "Historical Average Baseline",
        "database": "sqlite_connected"
    }
