import React, { useState, useMemo } from 'react';
import { 
  Bus, 
  MapPin, 
  Clock, 
  AlertTriangle, 
  Search, 
  Navigation2, 
  ChevronRight, 
  Sparkles, 
  ShieldCheck, 
  TrendingUp,
  Radio,
  ArrowRight
} from 'lucide-react';
import LiveMap from './LiveMap';

export default function PassengerDashboard({ 
  buses = [], 
  routes = [], 
  selectedBusId, 
  onSelectBus, 
  selectedRouteId, 
  onSelectRoute,
  routeDetail,
  liveDemoData = null
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [focusLiveDemo, setFocusLiveDemo] = useState(false);

  // Filter routes
  const filteredRoutes = useMemo(() => {
    return routes.filter((r) =>
      r.route_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.route_number.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [routes, searchTerm]);

  // Selected bus object
  const activeBus = useMemo(() => {
    return buses.find((b) => b.bus_id === selectedBusId) || buses[0] || null;
  }, [buses, selectedBusId]);

  return (
    <div className="space-y-6">
      {/* Top Quick Stats Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Online Fleet</span>
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center border border-cyan-500/20">
              <Bus className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-white font-mono">{buses.length}</span>
            <span className="text-xs text-emerald-400 font-medium">Buses Active</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400">All vehicles transmitting GPS coordinates</div>
        </div>

        <div className="p-4 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">AI Model Active</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center border border-indigo-500/20">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline space-x-2">
            <span className="text-xl font-bold text-indigo-300 font-mono">ST-GNN-TA</span>
            <span className="text-xs text-cyan-400 font-medium font-mono">94% Conf.</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400">Temporal Attention across transit graph</div>
        </div>

        <div className="p-4 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Next Stop ETA</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-cyan-300 font-mono">
              {activeBus ? `${activeBus.next_stop_eta_min} min` : '--'}
            </span>
            <span className="text-xs text-slate-400">
              {activeBus ? `@ ${activeBus.estimated_arrival_time}` : ''}
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 truncate">
            Target: {activeBus ? activeBus.next_stop_name : 'Select Bus'}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Corridor Delay</span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center border border-amber-500/20">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-amber-300 font-mono">
              {activeBus && activeBus.delay_min > 0 ? `+${activeBus.delay_min} min` : 'On Time'}
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400">Dynamic congestion evaluation</div>
        </div>
      </div>

      {/* Main Grid: Interactive Map & Live Corridor Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Interactive Map & Bus Selector */}
        <div className="lg:col-span-8 space-y-4">
          {/* Route Filter Pills & Mode Switcher */}
          <div className="p-3 bg-navy-900/70 border border-slate-800/80 rounded-2xl flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono font-semibold text-slate-400 px-2">ROUTES:</span>
              {routes.map((r) => {
                const isSelected = selectedRouteId === r.id && !focusLiveDemo;
                return (
                  <button
                    key={r.id}
                    onClick={() => {
                      setFocusLiveDemo(false);
                      onSelectRoute(r.id);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                      isSelected
                        ? 'bg-cyan-500 text-slate-950 font-bold shadow-md shadow-cyan-500/30'
                        : 'bg-slate-800/80 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    {r.route_number}
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setFocusLiveDemo((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all border ${
                focusLiveDemo
                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/30'
                  : 'bg-amber-500/10 text-amber-300 border-amber-500/40 hover:bg-amber-500/20'
              }`}
            >
              {focusLiveDemo ? '★ Focusing LIVEGPS DEMO' : 'Focus LIVEGPS DEMO (Bike)'}
            </button>
          </div>

          {/* LIVEGPS DEMO Real Android Phone Status Banner */}
          {liveDemoData?.latest_point && (
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-950/60 to-navy-900 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500 text-slate-950">
                    LIVEGPS DEMO
                  </span>
                  <span className="font-semibold text-white">
                    Android Phone on Bike • Virudhunagar → Sivakasi, TN
                  </span>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                    liveDemoData.active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                  }`}>
                    {liveDemoData.active ? 'LIVE' : 'LAST RECORDED'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 font-mono">
                  Coords: {liveDemoData.latest_point.latitude.toFixed(6)}, {liveDemoData.latest_point.longitude.toFixed(6)} | Speed: {liveDemoData.latest_point.speed_kmh} km/h
                  {liveDemoData.latest_point.accuracy_m !== null ? ` | Accuracy: ±${Math.round(liveDemoData.latest_point.accuracy_m)}m` : ''}
                </p>
              </div>
              <div className="text-right font-mono text-[11px] text-amber-300 shrink-0">
                <div>Updated: {new Date(liveDemoData.latest_point.received_at + 'Z').toLocaleTimeString()}</div>
                <div className="text-slate-400">{liveDemoData.total_points} real GPS pts</div>
              </div>
            </div>
          )}

          {/* Interactive Map */}
          <div className="h-[460px]">
            <LiveMap
              buses={buses}
              routeStops={routeDetail ? routeDetail.stops : []}
              selectedBusId={selectedBusId}
              onSelectBus={(b) => {
                setFocusLiveDemo(false);
                onSelectBus(b.bus_id);
              }}
              liveDemoData={liveDemoData}
              focusLiveDemo={focusLiveDemo}
            />
          </div>

          {/* Active Buses Card Carousel */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono flex items-center gap-2">
                <Radio className="w-4 h-4 text-cyan-400 animate-pulse" />
                Live En-Route Buses
              </h3>
              <span className="text-xs text-slate-400">Click a bus to track itinerary</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {buses.map((bus) => {
                const isSelected = selectedBusId === bus.bus_id;
                return (
                  <div
                    key={bus.bus_id}
                    onClick={() => onSelectBus(bus.bus_id)}
                    className={`p-4 rounded-xl cursor-pointer transition-all border ${
                      isSelected
                        ? 'bg-gradient-to-b from-slate-900 to-cyan-950/40 border-cyan-500 shadow-lg shadow-cyan-950/50 ring-1 ring-cyan-500'
                        : 'bg-navy-900/70 border-slate-800/80 hover:border-slate-700 hover:bg-navy-900'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-base text-white">{bus.bus_number}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800">
                        {bus.speed_kmh} km/h
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 font-medium mt-1 truncate">{bus.route_name}</p>

                    <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between">
                      <div>
                        <p className="text-[10px] text-slate-400 uppercase font-mono">Next Stop</p>
                        <p className="text-xs font-semibold text-white truncate max-w-[120px]">
                          {bus.next_stop_name}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-cyan-400 uppercase font-mono">ST-GNN ETA</p>
                        <p className="text-sm font-bold text-cyan-300 font-mono">
                          {bus.next_stop_eta_min} min
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Upcoming Stop-by-Stop Itinerary & Predictions */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-5 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-sm text-white">Route Itinerary & ETAs</h3>
                <p className="text-xs text-slate-400">{activeBus ? activeBus.route_name : 'Select bus'}</p>
              </div>
              <span className="text-xs font-mono font-semibold text-cyan-400 bg-cyan-950 px-2 py-1 rounded border border-cyan-800">
                AI Powered
              </span>
            </div>

            {/* Selected Bus Telemetry Summary */}
            {activeBus && (
              <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Assigned Bus:</span>
                  <span className="font-mono text-white font-semibold">{activeBus.bus_number}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Plate Number:</span>
                  <span className="font-mono text-slate-300">{activeBus.license_plate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Telemetry Speed:</span>
                  <span className="font-mono text-cyan-300">{activeBus.speed_kmh} km/h</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Predicted Arrival:</span>
                  <span className="font-mono text-emerald-400 font-semibold">{activeBus.estimated_arrival_time}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Model Used:</span>
                  <span className="font-mono text-indigo-300 font-semibold text-[11px] truncate max-w-[150px]">
                    {activeBus.model_used}
                  </span>
                </div>
              </div>
            )}

            {/* Upcoming Stops Timeline */}
            <div>
              <p className="text-xs font-mono text-slate-400 uppercase tracking-wider mb-3">
                Upcoming Corridors & Arrival Times
              </p>
              <div className="space-y-3 relative before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-800">
                {activeBus && activeBus.upcoming_stops && activeBus.upcoming_stops.length > 0 ? (
                  activeBus.upcoming_stops.map((stop, i) => (
                    <div key={stop.stop_id || i} className="flex items-start space-x-3 relative group">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 z-10 border ${
                        i === 0 
                          ? 'bg-cyan-500 text-slate-950 border-cyan-300 shadow-md shadow-cyan-500/40 font-bold' 
                          : 'bg-navy-950 text-slate-400 border-slate-700'
                      }`}>
                        <span className="text-[10px] font-mono">{i + 1}</span>
                      </div>
                      <div className="flex-1 min-w-0 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800/80 group-hover:border-slate-700 transition-colors">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold text-white truncate">{stop.stop_name}</p>
                          <span className="font-mono font-bold text-xs text-cyan-300">
                            +{stop.eta_minutes} min
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {i === 0 ? 'Immediate Next Stop' : 'Upcoming Corridor Node'}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-4 text-center text-xs text-slate-400">
                    No active itinerary data available.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
