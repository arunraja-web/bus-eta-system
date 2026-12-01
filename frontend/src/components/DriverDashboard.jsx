import React, { useState, useEffect } from 'react';
import { 
  Bus, 
  MapPin, 
  Play, 
  Square, 
  Send, 
  Radio, 
  Gauge, 
  Compass, 
  Clock, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle,
  Navigation
} from 'lucide-react';
import { api } from '../services/api';

export default function DriverDashboard({ buses = [], routes = [], onTripUpdated }) {
  const [selectedBusId, setSelectedBusId] = useState(buses[0]?.id || 1);
  const [selectedRouteId, setSelectedRouteId] = useState(routes[0]?.id || 1);
  const [driverName, setDriverName] = useState('Senior Captain Alex');
  const [activeTrip, setActiveTrip] = useState(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState(null);

  // Manual GPS Input state
  const [manualLat, setManualLat] = useState(51.1851);
  const [manualLon, setManualLon] = useState(71.3528);
  const [manualSpeed, setManualSpeed] = useState(32.0);

  // Fetch driver trip status on mount
  const checkStatus = async () => {
    try {
      const res = await api.getDriverTripStatus();
      if (res.active) {
        setActiveTrip(res);
        setManualLat(res.current_lat || 51.1851);
        setManualLon(res.current_lon || 71.3528);
        setManualSpeed(res.current_speed || 30.0);
      } else {
        setActiveTrip(null);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    checkStatus();
    const interval = setInterval(checkStatus, 4000);
    return () => clearInterval(interval);
  }, []);

  const handleStartTrip = async () => {
    setLoading(true);
    setMsg(null);
    try {
      const res = await api.startTrip(selectedBusId, selectedRouteId, driverName);
      setMsg({ type: 'success', text: `Trip #${res.trip.id} successfully started!` });
      await checkStatus();
      if (onTripUpdated) onTripUpdated();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.detail || 'Failed to start trip' });
    } finally {
      setLoading(false);
    }
  };

  const handleEndTrip = async () => {
    if (!activeTrip) return;
    setLoading(true);
    setMsg(null);
    try {
      await api.endTrip(activeTrip.trip_id);
      setMsg({ type: 'success', text: 'Trip terminated and archived in database.' });
      setActiveTrip(null);
      if (onTripUpdated) onTripUpdated();
    } catch (err) {
      setMsg({ type: 'error', text: 'Failed to end trip' });
    } finally {
      setLoading(false);
    }
  };

  const handleSendGPS = async () => {
    if (!activeTrip) return;
    setLoading(true);
    setMsg(null);
    try {
      const res = await api.updateGPS(activeTrip.trip_id, manualLat, manualLon, manualSpeed);
      setMsg({ 
        type: 'success', 
        text: `GPS ingested. Next: ${res.next_stop} | AI ETA: ${res.prediction?.predicted_eta_min} min` 
      });
      await checkStatus();
      if (onTripUpdated) onTripUpdated();
    } catch (err) {
      setMsg({ type: 'error', text: 'GPS update transmission failed' });
    } finally {
      setLoading(false);
    }
  };

  const handleStepSimulation = async () => {
    try {
      const res = await api.triggerSimulationStep();
      setMsg({ type: 'success', text: `Simulation tick #${res.step} advanced active buses.` });
      await checkStatus();
      if (onTripUpdated) onTripUpdated();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6">
      {/* Alert banner */}
      {msg && (
        <div className={`p-4 rounded-xl border flex items-center justify-between text-sm ${
          msg.type === 'success' 
            ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300' 
            : 'bg-rose-950/60 border-rose-500/40 text-rose-300'
        }`}>
          <span>{msg.text}</span>
          <button onClick={() => setMsg(null)} className="text-xs font-bold underline ml-4">Dismiss</button>
        </div>
      )}

      {/* Main Driver Control Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Trip Setup & Telemetry Gauges */}
        <div className="lg:col-span-7 space-y-6">
          {/* Trip Initiation Card */}
          <div className="p-6 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-base text-white flex items-center gap-2">
                  <Bus className="w-5 h-5 text-cyan-400" />
                  Trip Dispatch & Bus Assignment
                </h3>
                <p className="text-xs text-slate-400">Configure vehicle and route corridor</p>
              </div>
              <span className={`text-xs font-mono px-2.5 py-1 rounded-full font-semibold border ${
                activeTrip 
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' 
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}>
                {activeTrip ? 'TRIP ACTIVE' : 'STANDBY'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Driver Name</label>
                <input
                  type="text"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  disabled={!!activeTrip}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Select Bus</label>
                <select
                  value={selectedBusId}
                  onChange={(e) => setSelectedBusId(Number(e.target.value))}
                  disabled={!!activeTrip}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500 disabled:opacity-60"
                >
                  {buses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bus_number} ({b.license_plate})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Assigned Route</label>
                <select
                  value={selectedRouteId}
                  onChange={(e) => setSelectedRouteId(Number(e.target.value))}
                  disabled={!!activeTrip}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500 disabled:opacity-60"
                >
                  {routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.route_number} - {r.route_name.substring(0, 24)}...
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center space-x-3 pt-2">
              {!activeTrip ? (
                <button
                  onClick={handleStartTrip}
                  disabled={loading}
                  className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-600 hover:from-cyan-400 hover:to-sky-500 text-slate-950 font-bold text-sm flex items-center justify-center space-x-2 shadow-lg shadow-cyan-500/20 transition-all"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start Assigned Trip</span>
                </button>
              ) : (
                <button
                  onClick={handleEndTrip}
                  disabled={loading}
                  className="flex-1 py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm flex items-center justify-center space-x-2 shadow-lg shadow-rose-600/20 transition-all"
                >
                  <Square className="w-4 h-4 fill-current" />
                  <span>End Current Trip</span>
                </button>
              )}

              <button
                onClick={handleStepSimulation}
                className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-cyan-500/30 text-sm font-semibold flex items-center space-x-2 transition-all"
                title="Advance simulation by 1 stop segment"
              >
                <Navigation className="w-4 h-4" />
                <span>Simulate 1 Step</span>
              </button>
            </div>
          </div>

          {/* GPS Telemetry Ingestion Card */}
          <div className="p-6 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-base text-white flex items-center gap-2">
                  <Radio className="w-5 h-5 text-emerald-400 animate-pulse" />
                  GPS Coordinate Ingestion & Telemetry
                </h3>
                <p className="text-xs text-slate-400">Transmit real-world or simulated smartphone GPS coordinates</p>
              </div>
              <span className="text-[11px] font-mono text-slate-400">NMEA 0183 Compliant</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Latitude (°N)</label>
                <input
                  type="number"
                  step="0.0001"
                  value={manualLat}
                  onChange={(e) => setManualLat(parseFloat(e.target.value))}
                  disabled={!activeTrip}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-cyan-500 disabled:opacity-50"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Longitude (°E)</label>
                <input
                  type="number"
                  step="0.0001"
                  value={manualLon}
                  onChange={(e) => setManualLon(parseFloat(e.target.value))}
                  disabled={!activeTrip}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-cyan-500 disabled:opacity-50"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Speed (km/h)</label>
                <input
                  type="number"
                  step="0.5"
                  value={manualSpeed}
                  onChange={(e) => setManualSpeed(parseFloat(e.target.value))}
                  disabled={!activeTrip}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-cyan-500 disabled:opacity-50"
                />
              </div>
            </div>

            <button
              onClick={handleSendGPS}
              disabled={!activeTrip || loading}
              className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold text-sm border border-cyan-500/40 flex items-center justify-center space-x-2 transition-all disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
              <span>Broadcast GPS Location to Backend & Trigger AI Prediction</span>
            </button>
          </div>
        </div>

        {/* Right Column: Live Driver Telemetry & Next Stop AI ETA */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-base text-white">Live Route Telemetry</h3>
                <p className="text-xs text-slate-400">Cockpit navigation & next-stop arrivals</p>
              </div>
              <Sparkles className="w-4 h-4 text-cyan-400" />
            </div>

            {activeTrip ? (
              <div className="space-y-4">
                {/* Big Next Stop Card */}
                <div className="p-4 rounded-xl bg-gradient-to-tr from-cyan-950/60 to-slate-900 border border-cyan-500/40 space-y-2">
                  <div className="flex items-center justify-between text-xs text-cyan-400 font-mono">
                    <span>APPROACHING STOP #{activeTrip.current_stop_idx + 1}</span>
                    <span>AI PREDICTED</span>
                  </div>
                  <h4 className="text-lg font-bold text-white">{activeTrip.next_stop}</h4>

                  <div className="pt-2 flex items-baseline justify-between border-t border-slate-800">
                    <div>
                      <p className="text-[11px] text-slate-400">ST-GNN-TA Arrival</p>
                      <p className="text-2xl font-bold font-mono text-cyan-300">
                        {activeTrip.prediction?.predicted_eta_min || '--'} min
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-slate-400">Est. Time</p>
                      <p className="text-sm font-semibold font-mono text-slate-200">
                        {activeTrip.prediction?.predicted_arrival_time || '--'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Telemetry Grid */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl space-y-1">
                    <span className="text-slate-400">Current Velocity</span>
                    <p className="text-lg font-mono font-bold text-white">
                      {activeTrip.current_speed || 0} <span className="text-xs text-slate-400">km/h</span>
                    </p>
                  </div>

                  <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl space-y-1">
                    <span className="text-slate-400">Corridor Delay</span>
                    <p className="text-lg font-mono font-bold text-amber-400">
                      +{activeTrip.prediction?.delay_min || 0} <span className="text-xs text-slate-400">min</span>
                    </p>
                  </div>
                </div>

                {/* Remaining Route Stops List */}
                <div className="space-y-2">
                  <p className="text-xs font-mono text-slate-400 uppercase tracking-wider">
                    Assigned Route Corridor
                  </p>
                  <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                    {activeTrip.stops_remaining?.map((stopName, idx) => (
                      <div
                        key={idx}
                        className={`p-2 rounded-lg text-xs flex items-center justify-between border ${
                          idx === 0 
                            ? 'bg-cyan-950/40 border-cyan-800/80 text-cyan-200 font-semibold' 
                            : 'bg-slate-900/50 border-slate-800/60 text-slate-400'
                        }`}
                      >
                        <span className="truncate">{stopName}</span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {idx === 0 ? 'TARGET' : `+${(idx + 1) * 2.2}m`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center space-y-3">
                <AlertCircle className="w-10 h-10 text-slate-600 mx-auto" />
                <p className="text-sm font-semibold text-slate-300">Vehicle is Stationary</p>
                <p className="text-xs text-slate-400 max-w-xs mx-auto">
                  Select your assigned bus and route on the left, then click "Start Assigned Trip" to initiate live GPS broadcasting.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
