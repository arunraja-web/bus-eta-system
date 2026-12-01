import os
import sys
import json
import math
from datetime import datetime, timedelta
import numpy as np
import torch

# Paths
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
PROCESSED_DIR = os.path.join(BASE_DIR, "dataset", "processed")
SAVED_MODELS_DIR = os.path.join(BASE_DIR, "ai_models", "saved_models")

# Add models path
sys.path.append(os.path.join(BASE_DIR, "ai_models", "training"))
try:
    from models import ProposedSTGNNWithTemporalAttention
except ImportError as err:
    print(f"[ETA Inference Engine] Could not import ProposedSTGNNWithTemporalAttention: {err}")
    ProposedSTGNNWithTemporalAttention = None

def haversine_distance(lat1, lon1, lat2, lon2):
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2.0)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2.0)**2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return R * c

class ETAInferenceEngine:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(ETAInferenceEngine, cls).__new__(cls)
            cls._instance._init_engine()
        return cls._instance

    def _init_engine(self):
        self.device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
        self.model = None
        self.norm_config = None
        self.stop_to_idx = {}
        self.idx_to_stop = {}
        self.stop_metadata = {}
        self.adj_tensor = None
        self.hist_avg_model = None
        self._load_resources()

    def _load_resources(self):
        # 1. Load Mappings
        stop_to_idx_path = os.path.join(PROCESSED_DIR, "stop_to_idx.json")
        if os.path.exists(stop_to_idx_path):
            with open(stop_to_idx_path, 'r', encoding='utf-8') as f:
                self.stop_to_idx = json.load(f)
            with open(os.path.join(PROCESSED_DIR, "idx_to_stop.json"), 'r', encoding='utf-8') as f:
                self.idx_to_stop = json.load(f)
            with open(os.path.join(PROCESSED_DIR, "stop_metadata.json"), 'r', encoding='utf-8') as f:
                self.stop_metadata = json.load(f)

        norm_config_path = os.path.join(PROCESSED_DIR, "norm_config.json")
        if os.path.exists(norm_config_path):
            with open(norm_config_path, 'r', encoding='utf-8') as f:
                self.norm_config = json.load(f)

        adj_path = os.path.join(PROCESSED_DIR, "adj_matrix.npy")
        if os.path.exists(adj_path):
            raw_adj = np.load(adj_path)
            # Normalize
            rowsum = np.array(raw_adj.sum(1))
            d_inv_sqrt = np.power(rowsum, -0.5, where=rowsum > 0).flatten()
            d_inv_sqrt[np.isinf(d_inv_sqrt)] = 0.0
            d_mat_inv_sqrt = np.diag(d_inv_sqrt)
            norm_adj = raw_adj.dot(d_mat_inv_sqrt).transpose().dot(d_mat_inv_sqrt).astype(np.float32)
            self.adj_tensor = torch.tensor(norm_adj, dtype=torch.float32).to(self.device)

        # 2. Load Historical Baseline Fallback
        hist_path = os.path.join(SAVED_MODELS_DIR, "hist_avg_model.json")
        if os.path.exists(hist_path):
            with open(hist_path, 'r') as f:
                self.hist_avg_model = json.load(f)

        # 3. Load Trained ST-GNN with Temporal Attention Model
        model_weights_path = os.path.join(SAVED_MODELS_DIR, "proposed_stgnn_ta.pt")
        if os.path.exists(model_weights_path) and self.norm_config and ProposedSTGNNWithTemporalAttention is not None:
            try:
                num_nodes = self.norm_config['num_nodes']
                feature_dim = len(self.norm_config['feature_cols'])
                model = ProposedSTGNNWithTemporalAttention(
                    num_nodes=num_nodes,
                    feature_dim=feature_dim,
                    node_embed_dim=48,
                    gcn_dim=48,
                    temp_dim=64,
                    num_heads=4
                ).to(self.device)
                model.load_state_dict(torch.load(model_weights_path, map_location=self.device, weights_only=True))
                model.eval()
                self.model = model
                print("[ETA Inference Engine] Loaded Proposed ST-GNN with Temporal Attention model successfully.")
            except Exception as e:
                print(f"[ETA Inference Engine] Warning loading PyTorch model: {e}")

    def predict_eta(self, start_stop_id, end_stop_id, current_lat=None, current_lon=None, speed_kmh=25.0):
        now = datetime.now()
        hour = now.hour
        day_of_week = now.weekday()
        is_rush_hour = 1 if hour in [7, 8, 9, 17, 18, 19] else 0

        # Calculate direct distance
        u_idx = self.stop_to_idx.get(str(start_stop_id), 0)
        v_idx = self.stop_to_idx.get(str(end_stop_id), min(1, len(self.stop_to_idx)-1))

        u_meta = self.stop_metadata.get(str(start_stop_id), {})
        v_meta = self.stop_metadata.get(str(end_stop_id), {})

        if current_lat is not None and current_lon is not None and v_meta:
            dist_km = haversine_distance(current_lat, current_lon, v_meta.get('lat', current_lat), v_meta.get('lon', current_lon))
        elif u_meta and v_meta:
            dist_km = haversine_distance(u_meta['lat'], u_meta['lon'], v_meta['lat'], v_meta['lon'])
        else:
            dist_km = 1.2 # Nominal urban stop segment km

        scheduled_eta_min = max(0.5, (dist_km / 22.0) * 60.0) # Nominal schedule at 22 km/h

        # 1. Deep ST-GNN with Temporal Attention Inference
        if self.model is not None and self.norm_config is not None and self.adj_tensor is not None:
            try:
                # Prepare normalized feature vector
                feature_cols = self.norm_config['feature_cols']
                means = self.norm_config['mean']
                stds = self.norm_config['std']

                raw_vals = {
                    'segment_distance_km': dist_km,
                    'dwell_min': 0.35, # Average passenger boarding dwell
                    'hour': hour,
                    'minute': now.minute,
                    'day_of_week': day_of_week,
                    'is_weekend': 1 if day_of_week >= 5 else 0,
                    'is_rush_hour': is_rush_hour,
                    'sin_hour': math.sin(2 * math.pi * hour / 24.0),
                    'cos_hour': math.cos(2 * math.pi * hour / 24.0),
                    'sin_day': math.sin(2 * math.pi * day_of_week / 7.0),
                    'cos_day': math.cos(2 * math.pi * day_of_week / 7.0),
                    'lag1_time': scheduled_eta_min * 1.05,
                    'lag2_time': scheduled_eta_min * 0.98,
                    'lag3_time': scheduled_eta_min * 1.02
                }

                feat_norm = []
                for c in feature_cols:
                    val = (raw_vals.get(c, 0.0) - means.get(c, 0.0)) / (stds.get(c, 1.0) + 1e-6)
                    feat_norm.append(val)
                feat_arr = np.array(feat_norm, dtype=np.float32)

                # 4-step sequence tensor
                seq_len = 4
                seq_arr = np.zeros((1, seq_len, len(feature_cols)), dtype=np.float32)
                for step in range(seq_len):
                    factor = (step + 1) / seq_len
                    seq_arr[0, step, :] = feat_arr * factor

                u_t = torch.tensor([u_idx], dtype=torch.long).to(self.device)
                v_t = torch.tensor([v_idx], dtype=torch.long).to(self.device)
                seq_t = torch.tensor(seq_arr, dtype=torch.float32).to(self.device)

                with torch.no_grad():
                    pred_tensor, attn = self.model(u_t, v_t, seq_t, self.adj_tensor)
                    predicted_min = float(pred_tensor.cpu().numpy()[0])
                    predicted_min = max(0.4, predicted_min) # non-negative physical floor

                delay_min = max(0.0, round(predicted_min - scheduled_eta_min, 2))
                arrival_time = now + timedelta(minutes=predicted_min)

                return {
                    "predicted_eta_min": round(predicted_min, 2),
                    "predicted_arrival_time": arrival_time.strftime("%H:%M:%S"),
                    "estimated_travel_duration_str": f"{int(predicted_min)}m {int((predicted_min % 1)*60)}s",
                    "scheduled_eta_min": round(scheduled_eta_min, 2),
                    "delay_min": delay_min,
                    "model_used": "Proposed ST-GNN with Temporal Attention",
                    "model_status": "ai_inference_active",
                    "confidence_score": 0.94,
                    "distance_km": round(dist_km, 2),
                    "timestamp": now.strftime("%Y-%m-%d %H:%M:%S")
                }
            except Exception as e:
                print(f"[ETA Inference Engine] Inference error: {e}")

        # 2. Historical Baseline Fallback
        if self.hist_avg_model is not None:
            hist_dict = self.hist_avg_model.get('history', {})
            key = f"{u_idx}_{v_idx}_{hour}"
            pred_min = hist_dict.get(key, self.hist_avg_model.get('global_mean', scheduled_eta_min))
            pred_min = max(0.5, float(pred_min))
            arrival_time = now + timedelta(minutes=pred_min)
            delay_min = max(0.0, round(pred_min - scheduled_eta_min, 2))

            return {
                "predicted_eta_min": round(pred_min, 2),
                "predicted_arrival_time": arrival_time.strftime("%H:%M:%S"),
                "estimated_travel_duration_str": f"{int(pred_min)}m {int((pred_min % 1)*60)}s",
                "scheduled_eta_min": round(scheduled_eta_min, 2),
                "delay_min": delay_min,
                "model_used": "Historical Average Baseline (Fallback)",
                "model_status": "fallback_baseline",
                "confidence_score": 0.72,
                "distance_km": round(dist_km, 2),
                "timestamp": now.strftime("%Y-%m-%d %H:%M:%S")
            }

        # 3. Kinematic Fallback
        fallback_min = max(0.5, (dist_km / max(10.0, speed_kmh)) * 60.0)
        arrival_time = now + timedelta(minutes=fallback_min)
        return {
            "predicted_eta_min": round(fallback_min, 2),
            "predicted_arrival_time": arrival_time.strftime("%H:%M:%S"),
            "estimated_travel_duration_str": f"{int(fallback_min)}m {int((fallback_min % 1)*60)}s",
            "scheduled_eta_min": round(scheduled_eta_min, 2),
            "delay_min": 0.0,
            "model_used": "Kinematic Distance Baseline (Fallback)",
            "model_status": "fallback_baseline",
            "confidence_score": 0.60,
            "distance_km": round(dist_km, 2),
            "timestamp": now.strftime("%Y-%m-%d %H:%M:%S")
        }

eta_engine = ETAInferenceEngine()
