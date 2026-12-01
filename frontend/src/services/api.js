import axios from 'axios';

const API_BASE = '/api';

export const api = {
  // Authentication
  login: async (username, password) => {
    const res = await axios.post(`${API_BASE}/auth/login`, { username, password });
    return res.data;
  },
  register: async (username, email, password, role) => {
    const res = await axios.post(`${API_BASE}/auth/register`, { username, email, password, role });
    return res.data;
  },

  // Fleet & Routes
  getBuses: async () => {
    const res = await axios.get(`${API_BASE}/buses`);
    return res.data;
  },
  getRoutes: async () => {
    const res = await axios.get(`${API_BASE}/routes`);
    return res.data;
  },
  getRouteDetail: async (routeId) => {
    const res = await axios.get(`${API_BASE}/routes/${routeId}`);
    return res.data;
  },

  // Live Tracking
  getLiveTracking: async () => {
    const res = await axios.get(`${API_BASE}/live/tracking`);
    return res.data;
  },
  predictETA: async (startStopId, endStopId, lat, lon, speed) => {
    const res = await axios.post(`${API_BASE}/predict/eta`, {
      start_stop_id: startStopId,
      end_stop_id: endStopId,
      current_lat: lat,
      current_lon: lon,
      speed_kmh: speed
    });
    return res.data;
  },

  // Driver Controls
  startTrip: async (busId, routeId, driverName) => {
    const res = await axios.post(`${API_BASE}/driver/trip/start`, {
      bus_id: busId,
      route_id: routeId,
      driver_name: driverName
    });
    return res.data;
  },
  endTrip: async (tripId) => {
    const res = await axios.post(`${API_BASE}/driver/trip/end`, { trip_id: tripId });
    return res.data;
  },
  updateGPS: async (tripId, lat, lon, speed) => {
    const res = await axios.post(`${API_BASE}/driver/gps/update`, {
      trip_id: tripId,
      latitude: lat,
      longitude: lon,
      speed: speed
    });
    return res.data;
  },
  getDriverTripStatus: async (tripId) => {
    const url = tripId ? `${API_BASE}/driver/trip/status?trip_id=${tripId}` : `${API_BASE}/driver/trip/status`;
    const res = await axios.get(url);
    return res.data;
  },

  // Simulation
  triggerSimulationStep: async () => {
    const res = await axios.post(`${API_BASE}/simulation/step`);
    return res.data;
  },

  // Analytics & Research Benchmarks
  getAnalyticsOverview: async () => {
    const res = await axios.get(`${API_BASE}/analytics/overview`);
    return res.data;
  },
  getModelComparison: async () => {
    const res = await axios.get(`${API_BASE}/models/comparison`);
    return res.data;
  },
  getLossHistory: async () => {
    const res = await axios.get(`${API_BASE}/models/loss-history`);
    return res.data;
  },
  getPredictionsSample: async () => {
    const res = await axios.get(`${API_BASE}/models/predictions-sample`);
    return res.data;
  },
  getRecentPredictions: async (limit = 25) => {
    const res = await axios.get(`${API_BASE}/analytics/historical-predictions?limit=${limit}`);
    return res.data;
  },

  // Real Android Phone LIVEGPS DEMO (Separate from simulated bus GPS)
  startLiveGPSDemo: async (clearPrevious = false) => {
    const res = await axios.post(`${API_BASE}/live-gps-demo/start`, { clear_previous: clearPrevious });
    return res.data;
  },
  stopLiveGPSDemo: async () => {
    const res = await axios.post(`${API_BASE}/live-gps-demo/stop`);
    return res.data;
  },
  sendLiveGPSDemoPoint: async ({ latitude, longitude, speed, heading, accuracy, timestamp }) => {
    const res = await axios.post(`${API_BASE}/live-gps-demo/update`, {
      latitude,
      longitude,
      speed: speed ?? 0,
      heading: heading ?? null,
      accuracy: accuracy ?? null,
      timestamp
    });
    return res.data;
  },
  getLiveGPSDemoLatest: async (trailLimit = 100) => {
    const res = await axios.get(`${API_BASE}/live-gps-demo/latest?trail_limit=${trailLimit}`);
    return res.data;
  }
};
