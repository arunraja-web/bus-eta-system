import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import PassengerDashboard from './components/PassengerDashboard';
import DriverDashboard from './components/DriverDashboard';
import AdminAnalyticsDashboard from './components/AdminAnalyticsDashboard';
import LiveGPSDemoPanel from './components/LiveGPSDemoPanel';
import { api } from './services/api';

export default function App() {
  const [activeTab, setActiveTab] = useState('passenger');
  const [buses, setBuses] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [selectedRouteId, setSelectedRouteId] = useState(1);
  const [selectedBusId, setSelectedBusId] = useState(null);
  const [routeDetail, setRouteDetail] = useState(null);
  const [lastUpdated, setLastUpdated] = useState('');
  const [isSimulating, setIsSimulating] = useState(false);
  const [liveDemoData, setLiveDemoData] = useState(null);

  // Fetch Fleet & Live Tracking + Real Android Phone LIVEGPS DEMO (separate modes)
  const refreshLiveData = useCallback(async () => {
    try {
      const [tracking, demoStatus] = await Promise.all([
        api.getLiveTracking(),
        api.getLiveGPSDemoLatest().catch(() => null)
      ]);
      if (tracking && tracking.buses) {
        setBuses(tracking.buses);
        if (!selectedBusId && tracking.buses.length > 0) {
          setSelectedBusId(tracking.buses[0].bus_id);
        }
      }
      if (demoStatus) {
        setLiveDemoData(demoStatus);
      }
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      console.error("Live tracking update error:", err);
    }
  }, [selectedBusId]);

  // Initial load
  useEffect(() => {
    const initData = async () => {
      try {
        const rList = await api.getRoutes();
        setRoutes(rList);
        if (rList.length > 0) {
          setSelectedRouteId(rList[0].id);
        }
        await refreshLiveData();
      } catch (err) {
        console.error("Failed to load initial transit data:", err);
      }
    };
    initData();
  }, [refreshLiveData]);

  // Load Route Detail when selectedRouteId changes
  useEffect(() => {
    if (!selectedRouteId) return;
    const fetchDetail = async () => {
      try {
        const detail = await api.getRouteDetail(selectedRouteId);
        setRouteDetail(detail);
      } catch (e) {
        console.error("Error fetching route detail:", e);
      }
    };
    fetchDetail();
  }, [selectedRouteId]);

  // Polling loop for live telemetry updates every 3 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      refreshLiveData();
    }, 3000);
    return () => clearInterval(timer);
  }, [refreshLiveData]);

  // Simulation auto-stepper loop
  useEffect(() => {
    if (!isSimulating) return;
    const simTimer = setInterval(async () => {
      try {
        await api.triggerSimulationStep();
        await refreshLiveData();
      } catch (e) {
        console.error("Simulation tick error:", e);
      }
    }, 2800);
    return () => clearInterval(simTimer);
  }, [isSimulating, refreshLiveData]);

  const toggleSimulation = () => {
    setIsSimulating((prev) => !prev);
  };

  return (
    <div className="flex h-screen bg-navy-950 text-slate-100 overflow-hidden font-sans">
      {/* Sidebar Navigation */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        activeBusesCount={buses.length}
        isSimulating={isSimulating}
        onToggleSimulation={toggleSimulation}
      />

      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <Header
          activeTab={activeTab}
          onRefresh={refreshLiveData}
          lastUpdated={lastUpdated}
        />

        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'passenger' && (
            <PassengerDashboard
              buses={buses}
              routes={routes}
              selectedBusId={selectedBusId}
              onSelectBus={(id) => setSelectedBusId(id)}
              selectedRouteId={selectedRouteId}
              onSelectRoute={(id) => setSelectedRouteId(id)}
              routeDetail={routeDetail}
              liveDemoData={liveDemoData}
            />
          )}

          {activeTab === 'driver' && (
            <DriverDashboard
              buses={buses.map(b => ({ id: b.bus_id, bus_number: b.bus_number, license_plate: b.license_plate }))}
              routes={routes}
              onTripUpdated={refreshLiveData}
            />
          )}

          {activeTab === 'admin' && (
            <AdminAnalyticsDashboard />
          )}

          {activeTab === 'live_gps_demo' && (
            <LiveGPSDemoPanel onLivePointSent={refreshLiveData} />
          )}
        </main>
      </div>
    </div>
  );
}
