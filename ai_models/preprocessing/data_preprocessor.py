import os
import json
import math
import numpy as np
import pandas as pd
from datetime import datetime

DATASET_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "dataset"))
PROCESSED_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "dataset", "processed"))
os.makedirs(PROCESSED_DIR, exist_ok=True)

def haversine_distance(lat1, lon1, lat2, lon2):
    R = 6371.0 # Earth radius in kilometers
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2.0)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2.0)**2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return R * c

def preprocess_transit_data(sample_limit=150000):
    print("="*60)
    print("AI-DRIVEN BUS ETA: PREPROCESSING PIPELINE")
    print("="*60)

    # 1. Load GTFS Stops
    stops_file = os.path.join(DATASET_ROOT, "gtfs_data", "gtfs_data", "stops.txt")
    routes_file = os.path.join(DATASET_ROOT, "gtfs_data", "gtfs_data", "routes.txt")
    print(f"Loading GTFS stops from {stops_file}...")
    stops_df = pd.read_csv(stops_file, sep='\t', encoding='utf-8', encoding_errors='replace')
    
    # Create stop index mapping
    unique_stops = stops_df['stop_id'].unique().tolist()
    stop_to_idx = {sid: i for i, sid in enumerate(unique_stops)}
    idx_to_stop = {i: sid for sid, i in stop_to_idx.items()}
    num_nodes = len(unique_stops)
    print(f"Total Unique Bus Stops (Graph Nodes): {num_nodes}")

    stop_metadata = {}
    for _, row in stops_df.iterrows():
        sid = row['stop_id']
        stop_metadata[sid] = {
            "idx": stop_to_idx[sid],
            "name": str(row['stop_name']),
            "lat": float(row['stop_lat']),
            "lon": float(row['stop_lon'])
        }

    # 2. Build Spatial Graph Adjacency Matrix
    print("Building spatial network graph...")
    adj_matrix = np.zeros((num_nodes, num_nodes), dtype=np.float32)
    dist_matrix = np.zeros((num_nodes, num_nodes), dtype=np.float32)

    for i in range(num_nodes):
        for j in range(num_nodes):
            if i != j:
                s_i = stop_metadata[idx_to_stop[i]]
                s_j = stop_metadata[idx_to_stop[j]]
                d = haversine_distance(s_i['lat'], s_i['lon'], s_j['lat'], s_j['lon'])
                dist_matrix[i, j] = d

    # 3. Load Segment-Level Observations
    seg_file = os.path.join(DATASET_ROOT, "segment_level_data", "segment_level_data.csv")
    print(f"Loading segment-level trajectories from {seg_file}...")
    df = pd.read_csv(seg_file)
    print(f"Raw observations loaded: {len(df):,}")

    # Clean missing and invalid values
    df = df.dropna(subset=['start_guid', 'end_guid', 'start_time', 'run_time_in_seconds'])
    # Filter valid stop GUIDs
    df = df[df['start_guid'].isin(stop_to_idx) & df['end_guid'].isin(stop_to_idx)].copy()
    # Travel time filter: between 15 seconds (0.25 min) and 1800 seconds (30 min)
    df = df[(df['run_time_in_seconds'] >= 15) & (df['run_time_in_seconds'] <= 1800)].copy()

    print(f"Cleaned valid observations: {len(df):,}")

    # Map node indices
    df['u_idx'] = df['start_guid'].map(stop_to_idx)
    df['v_idx'] = df['end_guid'].map(stop_to_idx)

    # Populate edge adjacency based on observed bus routes
    edge_counts = df.groupby(['u_idx', 'v_idx']).size()
    for (u, v), count in edge_counts.items():
        # Edge weight inversely proportional to distance or normalized connectivity
        d = dist_matrix[u, v]
        weight = 1.0 / (d + 0.1) # Spatial proximity weight
        adj_matrix[u, v] = weight
        adj_matrix[v, u] = weight # Bidirectional corridor connectivity
    
    # Add self-loops to adjacency
    for i in range(num_nodes):
        adj_matrix[i, i] = 1.0

    print(f"Constructed Graph: {num_nodes} nodes, {np.count_nonzero(adj_matrix)} active edges/connections.")

    # Target: travel time in minutes
    df['target_travel_time_min'] = df['run_time_in_seconds'] / 60.0

    # Distance for each segment
    df['segment_distance_km'] = [dist_matrix[u, v] for u, v in zip(df['u_idx'], df['v_idx'])]

    # Temporal feature extraction
    df['start_time'] = pd.to_datetime(df['start_time'])
    df = df.sort_values(by='start_time').reset_index(drop=True)

    # Subsample if dataset is enormous to enable swift training while keeping high statistical power
    if sample_limit and len(df) > sample_limit:
        print(f"Subsampling {sample_limit:,} records chronologically to maintain balanced distribution...")
        # Take an evenly-spaced or recent high-density period
        step = max(1, len(df) // sample_limit)
        df = df.iloc[::step].iloc[:sample_limit].reset_index(drop=True)
        print(f"Selected {len(df):,} chronologically ordered records.")

    df['hour'] = df['start_time'].dt.hour
    df['minute'] = df['start_time'].dt.minute
    df['day_of_week'] = df['start_time'].dt.dayofweek
    df['is_weekend'] = (df['day_of_week'] >= 5).astype(int)
    # Rush hours: 07:00-09:59 and 17:00-19:59
    df['is_rush_hour'] = df['hour'].isin([7, 8, 9, 17, 18, 19]).astype(int)

    # Cyclical representations
    df['sin_hour'] = np.sin(2 * np.pi * df['hour'] / 24.0)
    df['cos_hour'] = np.cos(2 * np.pi * df['hour'] / 24.0)
    df['sin_day'] = np.sin(2 * np.pi * df['day_of_week'] / 7.0)
    df['cos_day'] = np.cos(2 * np.pi * df['day_of_week'] / 7.0)

    # Sequential trip lags (travel time of prior segments in the same trip)
    print("Computing sequence lag features per trip...")
    df['lag1_time'] = df.groupby('trip_id')['target_travel_time_min'].shift(1).fillna(df['target_travel_time_min'].median())
    df['lag2_time'] = df.groupby('trip_id')['target_travel_time_min'].shift(2).fillna(df['lag1_time'])
    df['lag3_time'] = df.groupby('trip_id')['target_travel_time_min'].shift(3).fillna(df['lag2_time'])
    df['dwell_min'] = df['dwell_time_in_seconds'] / 60.0

    # Chronological Split (70% Train, 15% Validation, 15% Test)
    n = len(df)
    train_end = int(0.70 * n)
    val_end = int(0.85 * n)

    train_df = df.iloc[:train_end].copy()
    val_df = df.iloc[train_end:val_end].copy()
    test_df = df.iloc[val_end:].copy()

    print(f"Data Splits: Train={len(train_df):,} ({len(train_df)/n*100:.1f}%), "
          f"Val={len(val_df):,} ({len(val_df)/n*100:.1f}%), "
          f"Test={len(test_df):,} ({len(test_df)/n*100:.1f}%)")
    print(f"Train Time Range: {train_df['start_time'].min()} to {train_df['start_time'].max()}")
    print(f"Val Time Range:   {val_df['start_time'].min()} to {val_df['start_time'].max()}")
    print(f"Test Time Range:  {test_df['start_time'].min()} to {test_df['start_time'].max()}")

    # Compute Feature Normalization Statistics from TRAIN only
    feature_cols = [
        'segment_distance_km', 'dwell_min', 'hour', 'minute', 'day_of_week',
        'is_weekend', 'is_rush_hour', 'sin_hour', 'cos_hour', 'sin_day', 'cos_day',
        'lag1_time', 'lag2_time', 'lag3_time'
    ]
    mean_stats = train_df[feature_cols].mean().to_dict()
    std_stats = train_df[feature_cols].std().replace(0, 1.0).to_dict()
    target_mean = float(train_df['target_travel_time_min'].mean())
    target_std = float(train_df['target_travel_time_min'].std())

    norm_config = {
        'feature_cols': feature_cols,
        'mean': mean_stats,
        'std': std_stats,
        'target_mean': target_mean,
        'target_std': target_std,
        'num_nodes': num_nodes
    }

    # Save processed outputs
    print("Saving processed data artifacts...")
    train_df.to_parquet(os.path.join(PROCESSED_DIR, "train.parquet"), index=False)
    val_df.to_parquet(os.path.join(PROCESSED_DIR, "val.parquet"), index=False)
    test_df.to_parquet(os.path.join(PROCESSED_DIR, "test.parquet"), index=False)

    np.save(os.path.join(PROCESSED_DIR, "adj_matrix.npy"), adj_matrix)
    np.save(os.path.join(PROCESSED_DIR, "dist_matrix.npy"), dist_matrix)

    with open(os.path.join(PROCESSED_DIR, "stop_to_idx.json"), 'w', encoding='utf-8') as f:
        json.dump(stop_to_idx, f, indent=2)

    with open(os.path.join(PROCESSED_DIR, "idx_to_stop.json"), 'w', encoding='utf-8') as f:
        json.dump(idx_to_stop, f, indent=2)

    with open(os.path.join(PROCESSED_DIR, "stop_metadata.json"), 'w', encoding='utf-8') as f:
        json.dump(stop_metadata, f, indent=2)

    with open(os.path.join(PROCESSED_DIR, "norm_config.json"), 'w', encoding='utf-8') as f:
        json.dump(norm_config, f, indent=2)

    print("[SUCCESS] Preprocessing completed successfully!")
    return norm_config

if __name__ == "__main__":
    preprocess_transit_data()
