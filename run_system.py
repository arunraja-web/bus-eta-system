import subprocess
import sys
import os
import time

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

def main():
    print("="*65)
    print("STARTING TRANSITGNN 2.0: BUS TRACKING & ETA PREDICTION SYSTEM")
    print("="*65)

    # 1. Start Backend FastAPI Server
    print("\n[1/2] Launching FastAPI Backend on http://localhost:8000 ...")
    backend_cmd = [
        sys.executable, "-m", "uvicorn", 
        "backend.app.main:app", 
        "--host", "0.0.0.0", 
        "--port", "8000",
        "--reload"
    ]
    backend_proc = subprocess.Popen(backend_cmd, cwd=BASE_DIR)

    # 2. Start Frontend Vite Server
    print("\n[2/2] Launching React Vite Frontend on http://localhost:5173 ...")
    frontend_dir = os.path.join(BASE_DIR, "frontend")
    frontend_cmd = "npm run dev"
    frontend_proc = subprocess.Popen(frontend_cmd, cwd=frontend_dir, shell=True)

    print("\n" + "="*65)
    print("SYSTEM RUNNING SUCCESSFULLY!")
    print(" - Backend REST APIs:  http://localhost:8000")
    print(" - Interactive API:    http://localhost:8000/docs")
    print(" - Web Dashboard:      http://localhost:5173")
    print("Press Ctrl+C to terminate both services.")
    print("="*65 + "\n")

    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\nStopping services...")
        backend_proc.terminate()
        frontend_proc.terminate()
        print("Shutdown complete.")

if __name__ == "__main__":
    main()
