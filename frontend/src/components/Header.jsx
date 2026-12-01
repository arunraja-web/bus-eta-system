import React from 'react';
import { Shield, Sparkles, Clock, RefreshCw, Zap } from 'lucide-react';

export default function Header({ activeTab, onRefresh, lastUpdated }) {
  const titles = {
    passenger: {
      title: 'Passenger Transit Portal',
      subtitle: 'Live Bus Tracking & Spatio-Temporal Graph ETA Predictions'
    },
    driver: {
      title: 'Driver Telemetry Dashboard',
      subtitle: 'Real-Time GPS Ingestion & Spatial Route Corridor Monitoring'
    },
    admin: {
      title: 'AI Analytics & Model Benchmark',
      subtitle: 'Numerical Research Evaluation: ST-GNN with Temporal Attention'
    },
    live_gps_demo: {
      title: 'LIVEGPS DEMO (Android Bike Tracker)',
      subtitle: 'Real Smartphone Geolocation API • Virudhunagar to Sivakasi, TN'
    }
  };

  const current = titles[activeTab] || titles.passenger;

  return (
    <header className="h-20 bg-navy-950/80 border-b border-slate-800/80 px-8 flex items-center justify-between backdrop-blur-md sticky top-0 z-20">
      <div>
        <div className="flex items-center space-x-3">
          <h2 className="text-xl font-bold text-white tracking-tight">{current.title}</h2>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-cyan-950/80 text-cyan-400 border border-cyan-800/60 font-mono">
            <Zap className="w-3 h-3" /> ST-GNN-TA Engine
          </span>
        </div>
        <p className="text-xs text-slate-400 mt-0.5">{current.subtitle}</p>
      </div>

      <div className="flex items-center space-x-4">
        {lastUpdated && (
          <div className="hidden sm:flex items-center space-x-1.5 text-xs text-slate-400 font-mono bg-slate-900/60 px-3 py-1.5 rounded-lg border border-slate-800">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            <span>Updated: {lastUpdated}</span>
          </div>
        )}

        <button
          onClick={onRefresh}
          className="p-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-cyan-400 border border-slate-800 hover:border-cyan-500/30 transition-all shadow-sm"
          title="Refresh Data Feed"
        >
          <RefreshCw className="w-4 h-4" />
        </button>

        <div className="flex items-center space-x-3 pl-3 border-l border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-600 to-cyan-500 flex items-center justify-center text-white font-bold text-sm shadow-md shadow-cyan-500/20">
            TS
          </div>
          <div className="hidden md:block">
            <p className="text-xs font-semibold text-slate-200">Transit System</p>
            <p className="text-[10px] text-emerald-400 font-mono">Verified Node</p>
          </div>
        </div>
      </div>
    </header>
  );
}
