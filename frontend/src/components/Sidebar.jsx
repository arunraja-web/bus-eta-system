import React from 'react';
import { 
  Bus, 
  MapPin, 
  Navigation, 
  BarChart3, 
  Cpu, 
  UserCheck, 
  Layers, 
  Radio, 
  ShieldCheck,
  Activity,
  Smartphone
} from 'lucide-react';

export default function Sidebar({ activeTab, setActiveTab, activeBusesCount = 4, isSimulating, onToggleSimulation }) {
  const navItems = [
    {
      id: 'passenger',
      label: 'Passenger Transit View',
      icon: Navigation,
      badge: 'Live',
      badgeColor: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
    },
    {
      id: 'driver',
      label: 'Driver Control Panel',
      icon: Bus,
      badge: 'GPS',
      badgeColor: 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
    },
    {
      id: 'admin',
      label: 'AI & Research Analytics',
      icon: BarChart3,
      badge: 'ST-GNN-TA',
      badgeColor: 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
    },
    {
      id: 'live_gps_demo',
      label: 'Android Phone GPS',
      icon: Smartphone,
      badge: 'LIVEGPS DEMO',
      badgeColor: 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
    }
  ];

  return (
    <aside className="w-72 bg-navy-950/95 border-r border-slate-800/80 flex flex-col justify-between shrink-0 h-screen sticky top-0 backdrop-blur-md z-30">
      <div>
        {/* Branding */}
        <div className="p-6 border-b border-slate-800/60">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 via-sky-600 to-blue-700 flex items-center justify-center shadow-lg shadow-cyan-500/20 border border-cyan-400/40">
              <Bus className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold text-white tracking-tight flex items-center gap-1.5">
                TRANSIT<span className="text-cyan-400">GNN</span>
                <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800">2.0</span>
              </h1>
              <p className="text-[11px] text-slate-400 font-medium">ST-GNN Temporal Attention</p>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <div className="px-4 py-6 space-y-1.5">
          <p className="px-3 text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2 font-mono">
            Operational Dashboards
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-medium transition-all duration-200 group ${
                  isActive
                    ? 'bg-gradient-to-r from-sky-600/25 to-cyan-600/15 text-white border border-cyan-500/40 shadow-lg shadow-cyan-950/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 border border-transparent'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <Icon className={`w-5 h-5 transition-colors ${isActive ? 'text-cyan-400' : 'text-slate-400 group-hover:text-slate-300'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold ${item.badgeColor}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Real-time Status Card */}
        <div className="px-4 mt-2">
          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800/80 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                Inference Server
              </span>
              <span className="font-mono text-emerald-400 font-semibold text-[11px]">ACTIVE</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Tracked Buses</span>
              <span className="font-mono text-cyan-400 font-bold">{activeBusesCount} Online</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Proposed Model</span>
              <span className="font-mono text-indigo-300 text-[10px] font-semibold">ST-GNN-TA</span>
            </div>
            <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800">
              <span className="text-slate-400">MAE Benchmark</span>
              <span className="font-mono text-cyan-300 font-bold">0.504 min</span>
            </div>
          </div>
        </div>
      </div>

      {/* Simulator Control & Footer */}
      <div className="p-4 border-t border-slate-800/70 space-y-3 bg-navy-950/60">
        <button
          onClick={onToggleSimulation}
          className={`w-full py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 transition-all border ${
            isSimulating
              ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 hover:bg-rose-500/30'
              : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40 hover:bg-cyan-500/25'
          }`}
        >
          <Activity className={`w-4 h-4 ${isSimulating ? 'animate-spin' : ''}`} />
          <span>{isSimulating ? 'Pause GPS Simulator' : 'Auto-Run GPS Simulator'}</span>
        </button>

        <div className="flex items-center justify-between px-1 text-[11px] text-slate-400 font-mono">
          <span className="flex items-center gap-1">
            <Radio className="w-3 h-3 text-cyan-400 animate-pulse" /> Live Telemetry
          </span>
          <span>v2.0.0</span>
        </div>
      </div>
    </aside>
  );
}
