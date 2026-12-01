import React, { useState, useEffect, useRef } from 'react';
import {
  Smartphone,
  Play,
  Square,
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Radio,
  ShieldAlert,
  WifiOff,
  Compass,
  Clock,
  Navigation
} from 'lucide-react';
import { api } from '../services/api';

export default function LiveGPSDemoPanel({ onLivePointSent }) {
  const [isTracking, setIsTracking] = useState(false);
  const [clearOnStart, setClearOnStart] = useState(true);
  const [latestCoords, setLatestCoords] = useState(null);
  const [lastUpdateTime, setLastUpdateTime] = useState(null);
  const [pointsSent, setPointsSent] = useState(0);
  const [errorMsg, setErrorMsg] = useState(null);
  const [accuracyWarning, setAccuracyWarning] = useState(null);
  const [networkError, setNetworkError] = useState(null);

  const watchIdRef = useRef(null);
  const lastSentAtRef = useRef(0);

  const isSecure = typeof window !== 'undefined' ? window.isSecureContext : true;
  const hasGeolocation = typeof navigator !== 'undefined' && 'geolocation' in navigator;

  // Cleanup watchPosition on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && hasGeolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [hasGeolocation]);

  const handlePositionSuccess = async (position) => {
    setErrorMsg(null);
    const { latitude, longitude, speed, heading, accuracy } = position.coords;
    const timestampIso = new Date(position.timestamp).toISOString();
    const speedKmh = speed !== null && speed !== undefined && !Number.isNaN(speed)
      ? Number((speed * 3.6).toFixed(2))
      : 0;

    // Warn if GPS accuracy is coarse (> 50m), but still report actual reading
    if (accuracy && accuracy > 50) {
      setAccuracyWarning(
        `Low GPS accuracy (${Math.round(accuracy)} m). Move outdoors or away from tall buildings for better satellite fix.`
      );
    } else {
      setAccuracyWarning(null);
    }

    setLatestCoords({
      latitude,
      longitude,
      speedKmh,
      heading: heading !== null && heading !== undefined && !Number.isNaN(heading) ? Math.round(heading) : null,
      accuracy: accuracy ? Math.round(accuracy) : null
    });
    setLastUpdateTime(new Date().toLocaleTimeString());

    // Throttle backend transmission to once every 2.5 seconds when new location arrives
    const nowMs = Date.now();
    if (nowMs - lastSentAtRef.current < 2500) {
      return;
    }
    lastSentAtRef.current = nowMs;

    try {
      await api.sendLiveGPSDemoPoint({
        latitude,
        longitude,
        speed: speed ?? 0,
        heading: heading !== null && heading !== undefined && !Number.isNaN(heading) ? heading : null,
        accuracy: accuracy ?? null,
        timestamp: timestampIso
      });
      setNetworkError(null);
      setPointsSent((prev) => prev + 1);
      if (onLivePointSent) onLivePointSent();
    } catch (err) {
      setNetworkError(
        'Network failure: Unable to reach FastAPI backend. Check your internet/tunnel connection.'
      );
    }
  };

  const handlePositionError = (err) => {
    switch (err.code) {
      case 1: // PERMISSION_DENIED
        setErrorMsg(
          'Location permission denied. Open Android Chrome Site Settings (lock icon in address bar) -> Permissions -> Location -> Allow.'
        );
        stopTracking();
        break;
      case 2: // POSITION_UNAVAILABLE
        setErrorMsg(
          'GPS position unavailable. Make sure Android Location / GPS is turned ON and you are outdoors with sky visibility.'
        );
        break;
      case 3: // TIMEOUT
        setErrorMsg(
          'GPS fix timed out (15s). Waiting for stronger satellite signal...'
        );
        break;
      default:
        setErrorMsg(`GPS Error: ${err.message || 'Unknown geolocation failure.'}`);
    }
  };

  const startTracking = async () => {
    setErrorMsg(null);
    setNetworkError(null);
    setAccuracyWarning(null);

    if (!isSecure) {
      setErrorMsg(
        'Browser Geolocation requires HTTPS! You are currently on an insecure HTTP connection. Use the HTTPS tunnel URL (e.g., Cloudflare Tunnel or ngrok) on your Android phone.'
      );
      return;
    }

    if (!hasGeolocation) {
      setErrorMsg('This browser does not support the HTML5 Geolocation API.');
      return;
    }

    try {
      await api.startLiveGPSDemo(clearOnStart);
      if (clearOnStart) {
        setPointsSent(0);
      }
    } catch (err) {
      setNetworkError('Could not initialize LIVEGPS DEMO session on backend.');
      return;
    }

    lastSentAtRef.current = 0;
    const watchId = navigator.geolocation.watchPosition(
      handlePositionSuccess,
      handlePositionError,
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 15000
      }
    );
    watchIdRef.current = watchId;
    setIsTracking(true);
  };

  const stopTracking = async () => {
    if (watchIdRef.current !== null && hasGeolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsTracking(false);
    try {
      await api.stopLiveGPSDemo();
      if (onLivePointSent) onLivePointSent();
    } catch (err) {
      // Ignore network error on stop
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Top LIVEGPS DEMO Banner */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-950/60 via-navy-900 to-navy-900 border border-amber-500/40 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start space-x-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center shrink-0">
              <Smartphone className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-500 text-slate-950">
                  LIVEGPS DEMO
                </span>
                <h2 className="text-lg font-bold text-white">
                  Real Android Smartphone GPS Tracker
                </h2>
              </div>
              <p className="text-xs text-amber-200/80 mt-1">
                Demo Route: <strong>Virudhunagar to Sivakasi, Tamil Nadu, India</strong> (Phone mounted on bike)
              </p>
            </div>
          </div>

          <span
            className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border self-start sm:self-center ${
              isTracking
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 animate-pulse'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            {isTracking ? '● STREAMING LIVE GPS' : '○ IDLE'}
          </span>
        </div>

        <div className="mt-3 pt-3 border-t border-amber-500/20 text-[11px] text-slate-300 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            <strong>Research Integrity Notice:</strong> This mode streams genuine Android hardware GPS coordinates for live field demonstration only. It is kept strictly separate from simulated bus GPS and is <strong>not</strong> used to claim bus ETA model accuracy.
          </span>
        </div>
      </div>

      {/* HTTPS Warning if insecure context */}
      {!isSecure && (
        <div className="p-4 rounded-xl bg-rose-950/70 border border-rose-500/50 text-rose-200 text-xs flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-sm text-white">HTTPS Required for Phone GPS</p>
            <p className="mt-1">
              Android Chrome blocks <code>navigator.geolocation.watchPosition()</code> on plain <code>http://</code> LAN IP addresses. Open this page using your HTTPS tunnel URL (Cloudflare Tunnel or ngrok).
            </p>
          </div>
        </div>
      )}

      {/* Error / Warning Alerts */}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-950/70 border border-rose-500/50 text-rose-200 text-xs flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {networkError && (
        <div className="p-4 rounded-xl bg-rose-950/70 border border-rose-500/50 text-rose-200 text-xs flex items-start gap-3">
          <WifiOff className="w-5 h-5 text-rose-400 shrink-0" />
          <span>{networkError}</span>
        </div>
      )}

      {accuracyWarning && (
        <div className="p-4 rounded-xl bg-amber-950/60 border border-amber-500/40 text-amber-200 text-xs flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          <span>{accuracyWarning}</span>
        </div>
      )}

      {/* Control Buttons Card */}
      <div className="p-6 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Radio className="w-5 h-5 text-amber-400" />
              Phone GPS Broadcast Controls
            </h3>
            <p className="text-xs text-slate-400">
              Keep this tab open and screen awake on Android Chrome while riding
            </p>
          </div>

          <label className="flex items-center space-x-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={clearOnStart}
              onChange={(e) => setClearOnStart(e.target.checked)}
              disabled={isTracking}
              className="rounded border-slate-700 bg-slate-950 text-amber-500 focus:ring-amber-500"
            />
            <span>Clear previous demo trail on Start</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            onClick={startTracking}
            disabled={isTracking}
            className="py-4 px-6 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-base flex items-center justify-center space-x-2 shadow-lg shadow-amber-500/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Start Tracking</span>
          </button>

          <button
            onClick={stopTracking}
            disabled={!isTracking}
            className="py-4 px-6 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-base flex items-center justify-center space-x-2 shadow-lg shadow-rose-600/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Square className="w-5 h-5 fill-current" />
            <span>Stop Tracking</span>
          </button>
        </div>
      </div>

      {/* Live Telemetry Readout */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-navy-900/80 border border-slate-800/80">
          <span className="text-xs text-slate-400 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-amber-400" /> Latitude
          </span>
          <p className="text-lg font-mono font-bold text-white mt-1">
            {latestCoords ? latestCoords.latitude.toFixed(6) : '--'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-navy-900/80 border border-slate-800/80">
          <span className="text-xs text-slate-400 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-amber-400" /> Longitude
          </span>
          <p className="text-lg font-mono font-bold text-white mt-1">
            {latestCoords ? latestCoords.longitude.toFixed(6) : '--'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-navy-900/80 border border-slate-800/80">
          <span className="text-xs text-slate-400 flex items-center gap-1.5">
            <Navigation className="w-3.5 h-3.5 text-cyan-400" /> Speed
          </span>
          <p className="text-lg font-mono font-bold text-cyan-300 mt-1">
            {latestCoords ? `${latestCoords.speedKmh} km/h` : '--'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-navy-900/80 border border-slate-800/80">
          <span className="text-xs text-slate-400 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-indigo-400" /> Heading
          </span>
          <p className="text-lg font-mono font-bold text-indigo-300 mt-1">
            {latestCoords && latestCoords.heading !== null ? `${latestCoords.heading}°` : 'N/A'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-navy-900/80 border border-slate-800/80">
          <span className="text-xs text-slate-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> GPS Accuracy
          </span>
          <p className={`text-lg font-mono font-bold mt-1 ${
            latestCoords?.accuracy > 50 ? 'text-amber-400' : 'text-emerald-400'
          }`}>
            {latestCoords?.accuracy ? `±${latestCoords.accuracy} m` : '--'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-navy-900/80 border border-slate-800/80">
          <span className="text-xs text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-400" /> Last Update
          </span>
          <p className="text-sm font-mono font-bold text-white mt-1.5">
            {lastUpdateTime || 'Waiting...'}
          </p>
          <p className="text-[11px] text-slate-400 font-mono mt-0.5">
            Sent: {pointsSent} pts
          </p>
        </div>
      </div>
    </div>
  );
}
