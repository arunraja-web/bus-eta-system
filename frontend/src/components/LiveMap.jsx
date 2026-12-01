import React, { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, CircleMarker, useMap } from 'react-leaflet';
import L from 'leaflet';

// Create custom bus SVG icon for Leaflet
const createBusIcon = (busNumber, isSelected = false) => {
  return L.divIcon({
    className: 'custom-bus-marker',
    html: `
      <div style="
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        transform: translate(-50%, -50%);
      ">
        <div style="
          background: ${isSelected ? '#06b6d4' : '#0284c7'};
          color: white;
          padding: 3px 8px;
          border-radius: 9999px;
          font-size: 11px;
          font-weight: 700;
          font-family: monospace;
          white-space: nowrap;
          box-shadow: 0 4px 12px rgba(6, 182, 212, 0.4);
          border: 2px solid #ffffff;
          margin-bottom: 2px;
          animation: ${isSelected ? 'bus-pulse 1.8s infinite' : 'none'};
        ">
          🚌 ${busNumber}
        </div>
        <div style="
          width: 14px;
          height: 14px;
          background: #38bdf8;
          border: 3px solid #ffffff;
          border-radius: 50%;
          box-shadow: 0 0 10px rgba(56, 189, 248, 0.8);
        "></div>
      </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 20]
  });
};

// Create custom LIVEGPS DEMO (Bike/Phone) icon for Leaflet
const createLiveDemoIcon = () => {
  return L.divIcon({
    className: 'custom-live-demo-marker',
    html: `
      <div style="
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        transform: translate(-50%, -50%);
      ">
        <div style="
          background: #f59e0b;
          color: #0f172a;
          padding: 3px 8px;
          border-radius: 9999px;
          font-size: 11px;
          font-weight: 800;
          font-family: monospace;
          white-space: nowrap;
          box-shadow: 0 4px 14px rgba(245, 158, 11, 0.55);
          border: 2px solid #ffffff;
          margin-bottom: 2px;
          animation: bus-pulse 1.6s infinite;
        ">
          🏍️ LIVEGPS DEMO
        </div>
        <div style="
          width: 14px;
          height: 14px;
          background: #fbbf24;
          border: 3px solid #ffffff;
          border-radius: 50%;
          box-shadow: 0 0 12px rgba(251, 191, 36, 0.9);
        "></div>
      </div>
    `,
    iconSize: [50, 40],
    iconAnchor: [25, 20]
  });
};

function MapRecenter({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center && center[0] && center[1]) {
      map.setView(center, zoom || 13);
    }
  }, [center, zoom, map]);
  return null;
}

export default function LiveMap({
  buses = [],
  routeStops = [],
  selectedBusId = null,
  onSelectBus,
  liveDemoData = null,
  focusLiveDemo = false,
  center = [51.185, 71.353],
  zoom = 13
}) {
  // Map bounds / center fallback
  const mapCenter = useMemo(() => {
    if (focusLiveDemo && liveDemoData?.latest_point) {
      return [liveDemoData.latest_point.latitude, liveDemoData.latest_point.longitude];
    }
    if (selectedBusId) {
      const bus = buses.find((b) => b.bus_id === selectedBusId);
      if (bus && bus.latitude && bus.longitude) {
        return [bus.latitude, bus.longitude];
      }
    }
    if (buses.length > 0 && buses[0].latitude) {
      return [buses[0].latitude, buses[0].longitude];
    }
    if (routeStops.length > 0) {
      return [routeStops[0].latitude, routeStops[0].longitude];
    }
    return center;
  }, [buses, routeStops, selectedBusId, liveDemoData, focusLiveDemo, center]);

  // Actual GPS trail for LIVEGPS DEMO (no fake coordinates)
  const liveDemoTrail = useMemo(() => {
    if (!liveDemoData?.trail || liveDemoData.trail.length === 0) return [];
    return liveDemoData.trail.map((pt) => [pt.latitude, pt.longitude]);
  }, [liveDemoData]);

  // Route path coordinates
  const routePolyline = useMemo(() => {
    return routeStops
      .filter((s) => s.latitude && s.longitude)
      .map((s) => [s.latitude, s.longitude]);
  }, [routeStops]);

  return (
    <div className="w-full h-full min-h-[460px] relative rounded-2xl overflow-hidden border border-slate-800/80 shadow-2xl bg-navy-950">
      <MapContainer
        center={mapCenter}
        zoom={zoom}
        scrollWheelZoom={true}
        className="w-full h-full"
      >
        <MapRecenter center={mapCenter} zoom={zoom} />

        {/* Dark Transit Tiles (CartoDB Dark Matter) */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />

        {/* Route Corridor Polyline */}
        {routePolyline.length > 1 && (
          <Polyline
            positions={routePolyline}
            pathOptions={{
              color: '#06b6d4',
              weight: 5,
              opacity: 0.75,
              dashArray: '8, 8',
              lineCap: 'round'
            }}
          />
        )}

        {/* Bus Stops */}
        {routeStops.map((stop, index) => (
          <CircleMarker
            key={`stop-${stop.id || stop.stop_id || index}`}
            center={[stop.latitude, stop.longitude]}
            radius={index === 0 || index === routeStops.length - 1 ? 7 : 5}
            pathOptions={{
              color: '#38bdf8',
              fillColor: index === 0 ? '#10b981' : index === routeStops.length - 1 ? '#f43f5e' : '#0f172a',
              fillOpacity: 0.9,
              weight: 2
            }}
          >
            <Popup>
              <div className="text-slate-100 p-1 min-w-[160px]">
                <div className="flex items-center justify-between border-b border-slate-700/60 pb-1 mb-1.5">
                  <span className="text-[10px] font-mono font-semibold text-cyan-400">Stop #{index + 1}</span>
                  <span className="text-[9px] text-slate-400 font-mono">GTFS</span>
                </div>
                <h4 className="font-bold text-sm text-white">{stop.stop_name}</h4>
                <p className="text-[11px] text-slate-400 mt-1 font-mono">
                  {stop.latitude.toFixed(4)}, {stop.longitude.toFixed(4)}
                </p>
              </div>
            </Popup>
          </CircleMarker>
        ))}

        {/* Active Buses */}
        {buses.map((bus) => {
          if (!bus.latitude || !bus.longitude) return null;
          const isSelected = selectedBusId === bus.bus_id;

          return (
            <Marker
              key={`bus-${bus.bus_id}`}
              position={[bus.latitude, bus.longitude]}
              icon={createBusIcon(bus.bus_number, isSelected)}
              eventHandlers={{
                click: () => onSelectBus && onSelectBus(bus)
              }}
            >
              <Popup>
                <div className="text-slate-100 p-2 min-w-[220px]">
                  <div className="flex items-center justify-between border-b border-slate-700/70 pb-1.5 mb-2">
                    <span className="font-bold text-sm text-cyan-400 font-mono">{bus.bus_number}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      LIVE
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Route:</span>
                      <span className="font-semibold text-white">{bus.route_name || bus.route_number}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Current Speed:</span>
                      <span className="font-mono text-cyan-300 font-medium">{bus.speed_kmh} km/h</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Next Stop:</span>
                      <span className="font-semibold text-white">{bus.next_stop_name}</span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-slate-800">
                      <span className="text-cyan-400 font-semibold">ST-GNN ETA:</span>
                      <span className="font-mono font-bold text-cyan-300 text-sm">
                        {bus.next_stop_eta_min} min
                      </span>
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-400">Est. Arrival:</span>
                      <span className="font-mono text-slate-300">{bus.estimated_arrival_time}</span>
                    </div>
                    {bus.delay_min > 0 && (
                      <div className="flex justify-between text-[11px]">
                        <span className="text-amber-400">Corridor Delay:</span>
                        <span className="font-mono text-amber-300">+{bus.delay_min} min</span>
                      </div>
                    )}
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
        {/* LIVEGPS DEMO Actual GPS Trail & Marker (Separate from Simulated Buses) */}
        {liveDemoTrail.length > 1 && (
          <Polyline
            positions={liveDemoTrail}
            pathOptions={{
              color: '#f59e0b',
              weight: 5,
              opacity: 0.9,
              lineCap: 'round'
            }}
          />
        )}

        {liveDemoData?.latest_point && (
          <Marker
            position={[liveDemoData.latest_point.latitude, liveDemoData.latest_point.longitude]}
            icon={createLiveDemoIcon()}
          >
            <Popup>
              <div className="text-slate-100 p-2 min-w-[230px]">
                <div className="flex items-center justify-between border-b border-slate-700/70 pb-1.5 mb-2">
                  <span className="font-bold text-xs px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-mono">
                    LIVEGPS DEMO
                  </span>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                    liveDemoData.active
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                      : 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}>
                    {liveDemoData.active ? 'ACTIVE' : 'LAST KNOWN'}
                  </span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Demo Route:</span>
                    <span className="font-semibold text-amber-300">Virudhunagar → Sivakasi</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Coordinates:</span>
                    <span className="font-mono text-white">
                      {liveDemoData.latest_point.latitude.toFixed(5)}, {liveDemoData.latest_point.longitude.toFixed(5)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Speed:</span>
                    <span className="font-mono text-cyan-300">{liveDemoData.latest_point.speed_kmh} km/h</span>
                  </div>
                  {liveDemoData.latest_point.accuracy_m !== null && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Accuracy:</span>
                      <span className="font-mono text-emerald-400">±{Math.round(liveDemoData.latest_point.accuracy_m)} m</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[11px] pt-1 border-t border-slate-800">
                    <span className="text-slate-400">Last Update:</span>
                    <span className="font-mono text-slate-300">
                      {new Date(liveDemoData.latest_point.received_at + 'Z').toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              </div>
            </Popup>
          </Marker>
        )}
      </MapContainer>

      {/* Floating Legend / Badge */}
      <div className="absolute top-4 right-4 z-[1000] bg-navy-950/90 border border-slate-800/80 px-3.5 py-2 rounded-xl backdrop-blur-md shadow-xl text-xs flex items-center space-x-3">
        <div className="flex items-center space-x-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400"></span>
          <span className="text-slate-300 font-medium text-[11px]">Live Bus</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
          <span className="text-slate-300 font-medium text-[11px]">LIVEGPS DEMO</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
          <span className="text-slate-300 font-medium text-[11px]">Start Stop</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-400"></span>
          <span className="text-slate-300 font-medium text-[11px]">Terminus</span>
        </div>
      </div>
    </div>
  );
}
