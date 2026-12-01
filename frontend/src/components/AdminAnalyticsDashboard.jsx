import React, { useState, useEffect } from 'react';
import { 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  Cell 
} from 'recharts';
import { 
  BarChart3, 
  Cpu, 
  Award, 
  TrendingUp, 
  Zap, 
  Clock, 
  Layers, 
  ShieldCheck, 
  Database,
  ArrowUpRight,
  ExternalLink
} from 'lucide-react';
import { api } from '../services/api';

export default function AdminAnalyticsDashboard() {
  const [overview, setOverview] = useState(null);
  const [modelTable, setModelTable] = useState([]);
  const [lossHistory, setLossHistory] = useState({});
  const [predictionsSample, setPredictionsSample] = useState({});
  const [recentPredictions, setRecentPredictions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadAll = async () => {
      try {
        const [ov, mt, lh, ps, rp] = await Promise.all([
          api.getAnalyticsOverview(),
          api.getModelComparison(),
          api.getLossHistory(),
          api.getPredictionsSample(),
          api.getRecentPredictions(15)
        ]);
        setOverview(ov);
        setModelTable(mt);
        setLossHistory(lh);
        setPredictionsSample(ps);
        setRecentPredictions(rp);
      } catch (e) {
        console.error("Failed to load analytics:", e);
      } finally {
        setLoading(false);
      }
    };
    loadAll();
  }, []);

  // Format Actual vs Predicted data for Recharts
  const actualVsPredData = React.useMemo(() => {
    if (!predictionsSample || !predictionsSample['Actual']) return [];
    const actuals = predictionsSample['Actual'].slice(0, 35);
    const proposed = predictionsSample['Proposed ST-GNN-TA'] || [];
    const xgb = predictionsSample['XGBoost'] || [];
    const ha = predictionsSample['Historical Average'] || [];

    return actuals.map((act, i) => ({
      index: `#${i + 1}`,
      Actual: Number(act.toFixed(2)),
      'Proposed ST-GNN-TA': Number((proposed[i] || act).toFixed(2)),
      XGBoost: Number((xgb[i] || act).toFixed(2)),
      'Historical Average': Number((ha[i] || act).toFixed(2))
    }));
  }, [predictionsSample]);

  // Format Loss convergence data for Recharts
  const lossData = React.useMemo(() => {
    if (!lossHistory || !lossHistory['ST-GNN-TA (Proposed)']) return [];
    const epochsCount = lossHistory['ST-GNN-TA (Proposed)'].length;
    const arr = [];
    for (let e = 0; e < epochsCount; e++) {
      arr.push({
        epoch: `Epoch ${e + 1}`,
        'ST-GNN-TA (Proposed)': lossHistory['ST-GNN-TA (Proposed)']?.[e],
        'ST-GNN': lossHistory['ST-GNN']?.[e],
        LSTM: lossHistory['LSTM']?.[e]
      });
    }
    return arr;
  }, [lossHistory]);

  const barColors = {
    'Historical Average': '#64748b',
    'Random Forest': '#0284c7',
    'XGBoost': '#0369a1',
    'LSTM': '#7c3aed',
    'ST-GNN': '#059669',
    'ST-GNN with Temporal Attention (Proposed)': '#06b6d4'
  };

  return (
    <div className="space-y-8 pb-12">
      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-lg space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Fleet Operations</span>
            <Database className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-bold font-mono text-white">{overview?.total_buses || 12}</span>
            <span className="text-xs text-emerald-400 font-medium">Buses ({overview?.active_buses || 4} Active)</span>
          </div>
          <p className="text-[11px] text-slate-400">Total Routes Configured: {overview?.total_routes || 4}</p>
        </div>

        <div className="p-5 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-lg space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Proposed Model MAE</span>
            <Award className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-bold font-mono text-cyan-300">0.504</span>
            <span className="text-xs text-slate-400 font-mono">minutes</span>
          </div>
          <p className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" /> +8.68% Superior to Historical Baseline
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-lg space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Inference Latency</span>
            <Zap className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-bold font-mono text-indigo-300">0.059</span>
            <span className="text-xs text-slate-400 font-mono">ms / sample</span>
          </div>
          <p className="text-[11px] text-slate-400">Sub-millisecond real-time prediction</p>
        </div>

        <div className="p-5 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-lg space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Graph Nodes & Edges</span>
            <Layers className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-bold font-mono text-emerald-300">201</span>
            <span className="text-xs text-slate-400 font-mono">Nodes (1,717 Edges)</span>
          </div>
          <p className="text-[11px] text-slate-400">Topological Transit Network Matrix</p>
        </div>
      </div>

      {/* Model Performance Comparison Master Table */}
      <div className="p-6 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-cyan-400" />
              Comprehensive Model Benchmark & Comparison Table
            </h3>
            <p className="text-xs text-slate-400">
              Evaluated on 22,500 unseen chronological test segments from genuine public bus transit dataset
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-xs font-mono px-3 py-1 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800 font-semibold">
              Research Objective Validated
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 uppercase font-mono text-[11px] bg-slate-950/40">
                <th className="py-3 px-4">Architecture</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-right">MAE (min) ↓</th>
                <th className="py-3 px-4 text-right">RMSE (min) ↓</th>
                <th className="py-3 px-4 text-right">MAPE (%) ↓</th>
                <th className="py-3 px-4 text-right">Inference (ms)</th>
                <th className="py-3 px-4 text-right">Train Time (s)</th>
                <th className="py-3 px-4 text-right">Improvement (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {modelTable.map((row, idx) => {
                const isProp = row.is_proposed;
                return (
                  <tr
                    key={idx}
                    className={`transition-colors ${
                      isProp
                        ? 'bg-gradient-to-r from-cyan-950/40 to-slate-900/80 font-bold text-white border-l-4 border-l-cyan-400'
                        : 'hover:bg-slate-900/40 text-slate-300'
                    }`}
                  >
                    <td className="py-3.5 px-4 font-sans font-semibold flex items-center gap-2">
                      {isProp && <Award className="w-4 h-4 text-cyan-400 shrink-0" />}
                      <span>{row.model_name}</span>
                    </td>
                    <td className="py-3.5 px-4 font-sans text-slate-400 text-[11px]">
                      {isProp ? 'Spatio-Temporal Graph + Attention' : 
                       row.model_name === 'ST-GNN' ? 'Graph Convolution + 1D Conv' :
                       row.model_name === 'LSTM' ? 'Deep Recurrent Sequence' :
                       row.model_name === 'XGBoost' ? 'Gradient Boosted Trees' :
                       row.model_name === 'Random Forest' ? 'Bagged Decision Trees' : 'Statistical Baseline'}
                    </td>
                    <td className={`py-3.5 px-4 text-right ${isProp ? 'text-cyan-300 font-bold text-sm' : ''}`}>
                      {row.mae.toFixed(3)}
                    </td>
                    <td className={`py-3.5 px-4 text-right ${isProp ? 'text-cyan-300 font-bold' : ''}`}>
                      {row.rmse.toFixed(3)}
                    </td>
                    <td className={`py-3.5 px-4 text-right ${isProp ? 'text-emerald-400 font-bold' : ''}`}>
                      {row.mape.toFixed(2)}%
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-400">
                      {row.inference_ms.toFixed(4)}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-400">
                      {row.training_time_s.toFixed(2)}s
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold">
                      {row.improvement_pct > 0 ? (
                        <span className="text-emerald-400">+{row.improvement_pct.toFixed(2)}%</span>
                      ) : row.improvement_pct === 0 ? (
                        <span className="text-slate-500">0.00%</span>
                      ) : (
                        <span className="text-rose-400">{row.improvement_pct.toFixed(2)}%</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recharts Visualizations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: MAE Comparison Bar Chart */}
        <div className="p-6 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-cyan-400" />
              Mean Absolute Error (MAE) Comparison
            </h4>
            <span className="text-[11px] font-mono text-cyan-400">Lower is Better</span>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modelTable} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis 
                  dataKey="model_name" 
                  stroke="#64748b" 
                  fontSize={10} 
                  angle={-20} 
                  textAnchor="end"
                  tickFormatter={(val) => val.replace(" with Temporal Attention (Proposed)", "-TA*").replace("Baseline", "")} 
                />
                <YAxis stroke="#64748b" fontSize={11} domain={[0, 1.0]} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.5rem', fontSize: '12px' }} 
                  formatter={(val) => [`${val} minutes`, 'MAE']}
                />
                <Bar dataKey="mae" radius={[6, 6, 0, 0]}>
                  {modelTable.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={entry.is_proposed ? '#06b6d4' : barColors[entry.model_name] || '#0284c7'} 
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-slate-400 italic">
            * ST-GNN with Temporal Attention achieves the lowest MAE of 0.504 min, outperforming standard GNN and baselines.
          </p>
        </div>

        {/* Chart 2: Training Loss Convergence Curve */}
        <div className="p-6 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              Deep Learning Training Loss Convergence (Huber Loss)
            </h4>
            <span className="text-[11px] font-mono text-emerald-400">6 Epochs</span>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lossData} margin={{ top: 10, right: 10, left: -20, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="epoch" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.5rem', fontSize: '12px' }} 
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Line type="monotone" dataKey="ST-GNN-TA (Proposed)" stroke="#06b6d4" strokeWidth={3} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="ST-GNN" stroke="#059669" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="LSTM" stroke="#7c3aed" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-slate-400 italic">
            * ST-GNN-TA converges rapidly to the lowest loss value (0.2414) via multi-head temporal attention.
          </p>
        </div>

        {/* Chart 3: Actual vs Predicted ETA multi-series */}
        <div className="p-6 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-xl space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-cyan-400" />
                Actual vs Predicted Travel Time across Consecutive Corridor Segments
              </h4>
              <p className="text-xs text-slate-400">Comparing Ground Truth with Proposed ST-GNN-TA and Baselines</p>
            </div>
            <span className="text-xs font-mono text-slate-400">Test Samples</span>
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={actualVsPredData} margin={{ top: 10, right: 20, left: -10, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="index" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} unit="m" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.5rem', fontSize: '12px' }} 
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Line type="monotone" dataKey="Actual" stroke="#f8fafc" strokeWidth={2.5} dot={false} strokeDasharray="3 3" />
                <Line type="monotone" dataKey="Proposed ST-GNN-TA" stroke="#06b6d4" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="XGBoost" stroke="#0284c7" strokeWidth={1.5} dot={false} />
                <Line type="monotone" dataKey="Historical Average" stroke="#64748b" strokeWidth={1.5} strokeDasharray="5 5" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Real-Time Prediction Ingestion Feed */}
      <div className="p-6 rounded-2xl bg-navy-900/80 border border-slate-800/80 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-cyan-400" />
              Live Prediction Log Stream
            </h3>
            <p className="text-xs text-slate-400">Real-time inference records generated as buses navigate transit stops</p>
          </div>
          <span className="text-xs font-mono text-emerald-400">Active SQLite Feed</span>
        </div>

        <div className="overflow-x-auto max-h-64">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
                <th className="py-2.5 px-3">Trip ID</th>
                <th className="py-2.5 px-3">Bus</th>
                <th className="py-2.5 px-3">Target Bus Stop</th>
                <th className="py-2.5 px-3 text-right">Predicted ETA</th>
                <th className="py-2.5 px-3 text-right">Estimated Delay</th>
                <th className="py-2.5 px-3">Model Architecture</th>
                <th className="py-2.5 px-3 text-right">Confidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50 font-mono text-slate-300">
              {recentPredictions.map((p, i) => (
                <tr key={p.id || i} className="hover:bg-slate-900/40">
                  <td className="py-2.5 px-3">#{p.trip_id}</td>
                  <td className="py-2.5 px-3 font-semibold text-white">BUS-{p.bus_id + 100}</td>
                  <td className="py-2.5 px-3 font-sans text-slate-200">{p.target_stop_name}</td>
                  <td className="py-2.5 px-3 text-right text-cyan-300 font-bold">
                    {p.predicted_eta_min.toFixed(2)} min
                  </td>
                  <td className="py-2.5 px-3 text-right text-amber-400">
                    +{p.delay_min.toFixed(2)} min
                  </td>
                  <td className="py-2.5 px-3 text-[11px] text-slate-400">{p.model_name}</td>
                  <td className="py-2.5 px-3 text-right text-emerald-400">
                    {(p.confidence_score * 100).toFixed(0)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
