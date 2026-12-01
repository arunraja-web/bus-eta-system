# Beginner's Step-by-Step Guide: Real Android Phone GPS Demo (`LIVEGPS DEMO`)

This guide explains how to stream **real GPS coordinates** from an Android smartphone (mounted securely on a bike) along the **Virudhunagar → Sivakasi, Tamil Nadu** route into your existing `bus-eta-system` (TransitGNN 2.0) web application.

> **Important Note:**
> - **Simulated Bus GPS** and **LIVEGPS DEMO (Android Phone on Bike)** are completely separate modes.
> - Real bike GPS data is labeled **LIVEGPS DEMO** and is **not** used to claim bus ETA model accuracy.

---

## Why HTTPS Is Required
Android Chrome **blocks** the browser's `navigator.geolocation.watchPosition()` API on plain `http://` network IP addresses (like `http://192.168.1.5:5173`) for security reasons.
To give your Android phone a trusted **`https://`** URL in 1 minute, we use **Cloudflare Quick Tunnel** (`cloudflared`) or **ngrok**. Because Vite already proxies `/api` to your FastAPI backend on port `8000`, you only need **one** HTTPS tunnel for port `5173`.

---

## Step 1: Start the Backend and Frontend on Your Laptop

1. Open a terminal in `e:\New folder (3)\bus-eta-system`.
2. Run:
   ```bash
   python run_system.py
   ```
3. Confirm both servers are running:
   - FastAPI Backend: `http://localhost:8000`
   - React Frontend: `http://localhost:5173`

*(Keep this terminal window open.)*

---

## Step 2: Create a Free HTTPS URL (Choose Option A or Option B)

### Option A: Cloudflare Tunnel (Recommended — No Account Needed)
1. Download `cloudflared` for Windows (or install via `winget install Cloudflare.cloudflared`).
2. Open a **second** terminal and run:
   ```bash
   cloudflared tunnel --url http://localhost:5173
   ```
3. Look for the generated HTTPS link in the output, e.g.:
   ```
   https://example-words-here.trycloudflare.com
   ```

### Option B: ngrok
1. Install ngrok (`winget install ngrok.ngrok`) and sign in once with `ngrok config add-authtoken <YOUR_TOKEN>`.
2. Open a **second** terminal and run:
   ```bash
   ngrok http 5173
   ```
3. Copy the `https://....ngrok-free.app` Forwarding URL.

---

## Step 3: Open the App on Your Android Phone

1. Make sure your laptop stays turned on and connected to the internet (e.g., via mobile hotspot or Wi-Fi), and your Android phone has mobile data (4G/5G) enabled for the ride.
2. Turn **ON** Location (GPS) in your Android Quick Settings.
3. Open **Google Chrome** on your Android phone and paste the `https://...` URL from Step 2.
4. Tap the **Android Phone GPS (`LIVEGPS DEMO`)** tab in the sidebar.
5. Tap **Start Tracking**.
6. When Chrome asks **"Allow this site to access your device's location?"**, tap **While using the app** / **Allow**.

> **Troubleshooting Permission Denied:**
> Tap the lock/tune icon to the left of the URL in Android Chrome → **Permissions** → **Location** → **Allow**, then reload the page.

---

## Step 4: Test on Bike (Virudhunagar → Sivakasi)

1. Mount the Android phone securely on your bike handle/holder.
2. Keep the Chrome tab open and screen awake while riding from **Virudhunagar** toward **Sivakasi**.
3. On the phone screen, verify:
   - Status shows **`● STREAMING LIVE GPS`**
   - Latitude & Longitude update every few seconds (around `9.58xx, 77.95xx` near Virudhunagar moving toward `9.45xx, 77.80xx` near Sivakasi).
   - Accuracy is ideally under `±20 m` outdoors.
4. On your laptop (or another viewer browser) open `http://localhost:5173` → **Passenger Transit View**:
   - Click **`Focus LIVEGPS DEMO (Bike)`** above the map.
   - You will see the amber **`🏍️ LIVEGPS DEMO`** marker moving along your actual GPS trail in real time!
5. When finished, tap **Stop Tracking** on the Android phone.
