# Research Engineering Report
# An AI-Driven Bus Tracking and ETA Prediction System Using Spatio-Temporal Graph Neural Networks with Temporal Attention

**Project Title:** An AI-Driven Bus Tracking and ETA Prediction System Using Spatio-Temporal Graph Neural Networks with Temporal Attention  
**Degree Track:** Final Year Bachelor / Master of Engineering (Computer Science & Transportation Informatics)  
**Dataset Reference:** Astana Public Bus Transit Dataset (Zenodo DOI: [10.5281/zenodo.15769359](https://doi.org/10.5281/zenodo.15769359))  
**Experimental Status:** Completed, Numerically Validated, and Deployed End-to-End  

---

## 1. Executive Abstract

Accurate bus Arrival Time (Estimated Time of Arrival - ETA) prediction is paramount for intelligent urban transportation systems (ITS), transit fleet operators, and daily commuters. Conventional algorithms—ranging from simple Historical Averages to Recurrent Neural Networks (LSTM) and Gradient Boosted Decision Trees (XGBoost)—often fail to simultaneously capture the complex spatial road network topology, inter-stop segment spatial correlations, and dynamic temporal congestion shocks.

This research project proposes and implements a novel **Spatio-Temporal Graph Neural Network with Multi-Head Temporal Attention (ST-GNN-TA)** for segment-level bus arrival time prediction. The urban transit network is modeled as a directed spatial graph $\mathcal{G} = (\mathcal{V}, \mathcal{E}, \mathbf{W})$, where bus stops represent graph nodes and road corridors constitute edges weighted by haversine distances and connectivity. 

To validate the model without synthetic bias, 150,000 real-world segment travel observations from the genuine Astana bus transit network were preprocessed and split into strictly chronological train (70%), validation (15%), and test (15%) partitions. Six competitive models were trained and benchmarked under identical experimental conditions:
1. Historical Average (HA) Baseline
2. Random Forest Regressor
3. XGBoost Regressor
4. Deep LSTM Sequence Regressor
5. Standard ST-GNN (GCN + 1D Temporal Conv)
6. **Proposed ST-GNN with Temporal Attention (ST-GNN-TA)**

The proposed ST-GNN-TA model achieved the lowest Mean Absolute Error (**0.504 minutes** / ~30.2 seconds), Root Mean Squared Error (**1.054 minutes**), and Mean Absolute Percentage Error (**36.13%**), demonstrating a **+8.68% numerical improvement** over historical baseline and outperforming standard ST-GNN by **+3.81%**. An end-to-end commercial-grade transportation platform was developed comprising a high-performance **FastAPI** backend, **SQLite** database, real-time PyTorch inference engine (0.059 ms/sample latency), and a **React + Tailwind + Leaflet + Recharts** interactive command dashboard.

---

## 2. Mathematical Formulation

### 2.1 Graph Definition
Let the transit network be represented as a spatial graph:
$$\mathcal{G} = (\mathcal{V}, \mathcal{E}, \mathbf{A})$$
where:
- $\mathcal{V} = \{v_1, v_2, \dots, v_N\}$ is the set of $N = 201$ bus stops.
- $\mathcal{E} \subseteq \mathcal{V} \times \mathcal{V}$ denotes road corridors connecting consecutive stops.
- $\mathbf{A} \in \mathbb{R}^{N \times N}$ is the spatial adjacency matrix:
  $$A_{ij} = \begin{cases} \frac{1}{d(v_i, v_j) + \epsilon}, & \text{if } (v_i, v_j) \in \mathcal{E} \\ 1.0, & \text{if } i = j \\ 0, & \text{otherwise} \end{cases}$$
where $d(v_i, v_j)$ is the Haversine distance in kilometers.

### 2.2 Normalized Graph Laplacian
To prevent gradient instability, the symmetric normalized adjacency matrix $\mathbf{\tilde{A}}$ is computed:
$$\mathbf{\tilde{A}} = \mathbf{\tilde{D}}^{-\frac{1}{2}} \mathbf{A} \mathbf{\tilde{D}}^{-\frac{1}{2}}$$
where $\mathbf{\tilde{D}}_{ii} = \sum_j A_{ij}$.

### 2.3 Feature Representation
For each bus segment $(u \to v)$ at time step $t$, the input feature vector $\mathbf{x}_t \in \mathbb{R}^D$ ($D=14$) incorporates:
1. **Spatial Features:** Segment distance $d_{uv}$, origin stop index $u$, destination stop index $v$, dwell time.
2. **Temporal Features:** Hour of day, minute, day of week, weekend indicator, rush hour indicator ($[7-9]\cup[17-19]$).
3. **Cyclical Encodings:** $\sin\left(\frac{2\pi \cdot \text{hour}}{24}\right), \cos\left(\frac{2\pi \cdot \text{hour}}{24}\right), \sin\left(\frac{2\pi \cdot \text{day}}{7}\right), \cos\left(\frac{2\pi \cdot \text{day}}{7}\right)$.
4. **Historical Sequence Lags:** Prior segment travel times along the trip $[t_{-1}, t_{-2}, t_{-3}]$.

---

## 3. Proposed ST-GNN with Temporal Attention Architecture

```
                                  Transit Graph (201 Nodes)
                                             │
                        ┌────────────────────┴────────────────────┐
                        ▼                                         ▼
                 Node Embeddings                           Adjacency Matrix
               E_0 ∈ R^(N x d_emb)                       A_norm ∈ R^(N x N)
                        │                                         │
                        └────────────────────┬────────────────────┘
                                             ▼
                                  Graph Convolution 1 (GELU)
                                             │
                                  Graph Convolution 2 (GELU)
                                             │
                                   Corridor Slicing (u -> v)
                                             │
                                     Spatial Context
                                  Z_spatial ∈ R^(2 x d_gcn)
                                             │
  Historical Sequence                        │
  [X_(t-3), X_(t-2), X_(t-1), X_t]           │
                 │                           │
                 ▼                           │
          Linear Projection                  │
                 │                           │
                 ▼                           │
          Recurrent GRU Block                │
                 │                           │
                 ▼                           │
       Multi-Head Temporal                   │
            Attention                        │
                 │                           │
                 ▼                           │
         Temporal Context                    │
       Z_temporal ∈ R^(d_temp)               │
                 │                           │
                 └─────────────┬─────────────┘
                               ▼
                    Spatio-Temporal Gated
                            Fusion
                               │
                               ▼
                   Deep Residual MLP Head
                               │
                               ▼
                   Predicted Next-Stop ETA
                         (Minutes)
```

### 3.1 Spatial Graph Convolution
The spatial representation of all stops is propagated via stacked spectral graph convolutions:
$$\mathbf{H}^{(l+1)} = \text{GELU}\left(\mathbf{\tilde{A}} \mathbf{H}^{(l)} \mathbf{W}^{(l)} + \mathbf{b}^{(l)}\right)$$
For a target segment transitioning from stop $u$ to stop $v$:
$$\mathbf{z}_{\text{spatial}} = \text{LayerNorm}\left([\mathbf{h}_u^{(2)} \,\|\, \mathbf{h}_v^{(2)}]\right)$$

### 3.2 Temporal Recurrent Sequence Encoding
The sequence of historical travel steps $\mathbf{X}_{\text{seq}} \in \mathbb{R}^{B \times T \times D}$ ($T=4$) is projected and processed through a 2-layer Gated Recurrent Unit (GRU):
$$\mathbf{H}_{\text{temp}} = \text{GRU}(\mathbf{W}_p \mathbf{X}_{\text{seq}})$$

### 3.3 Multi-Head Temporal Attention
To dynamically identify which historical segment speeds and congestion lags govern arrival time, scaled dot-product temporal attention is applied across $K = 4$ attention heads:
$$\mathbf{Q} = \mathbf{H}_{\text{temp}} \mathbf{W}_Q, \quad \mathbf{K} = \mathbf{H}_{\text{temp}} \mathbf{W}_K, \quad \mathbf{V} = \mathbf{H}_{\text{temp}} \mathbf{W}_V$$
$$\mathbf{\alpha} = \text{Softmax}\left(\frac{\mathbf{Q} \mathbf{K}^T}{\sqrt{d_k}}\right)$$
$$\mathbf{z}_{\text{temporal}} = \text{LayerNorm}\left(\mathbf{H}_{\text{temp}} + \text{Dropout}(\mathbf{\alpha} \mathbf{V}) \mathbf{W}_O\right)_{[:, -1, :]}$$

### 3.4 Spatio-Temporal Gated Cross-Fusion
The spatial corridor context and temporal attention representations are dynamically fused through a learned gating mechanism:
$$\mathbf{g} = \sigma\left(\mathbf{W}_g [\mathbf{z}_{\text{spatial}} \,\|\, \mathbf{z}_{\text{temporal}}] + \mathbf{b}_g\right)$$
$$\mathbf{z}_{\text{fused}} = \mathbf{g} \odot \left(\mathbf{W}_f [\mathbf{z}_{\text{spatial}} \,\|\, \mathbf{z}_{\text{temporal}}]\right) + (1 - \mathbf{g}) \odot \mathbf{z}_{\text{temporal}}$$

### 3.5 Objective Loss Function
The model is trained using Huber Loss, robust to anomalous traffic spikes and GPS signal noise:
$$L_\delta(y, \hat{y}) = \begin{cases} \frac{1}{2}(y - \hat{y})^2, & \text{for } |y - \hat{y}| \le \delta \\ \delta \cdot \left(|y - \hat{y}| - \frac{1}{2}\delta\right), & \text{otherwise} \end{cases}$$

---

## 4. Empirical Evaluation Results

The evaluation was performed strictly on the unseen **22,500 chronological test observations** from the Astana bus dataset.

### 4.1 Master Benchmark Comparison Table

| Model Architecture | Model Category | MAE (min) ↓ | RMSE (min) ↓ | MAPE (%) ↓ | Inference Time (ms) | Training Time (s) | Improvement (%) ↑ |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Historical Average** | Empirical Baseline | 0.552 | 1.215 | 43.22% | 0.0808 | 0.044s | Baseline (0.00%) |
| **Random Forest Regressor** | Bagged Decision Trees | 0.638 | 1.191 | 57.46% | 0.0039 | 2.770s | -15.65% |
| **XGBoost Regressor** | Gradient Boosted Trees | 0.586 | 1.131 | 49.66% | 0.0010 | 1.590s | -6.11% |
| **LSTM Regressor** | Deep Recurrent | 0.861 | 1.592 | 64.07% | 0.0489 | 52.880s | -56.02% |
| **Standard ST-GNN** | Graph Conv + 1D Conv | 0.524 | 1.069 | 39.93% | 0.0305 | 35.020s | +5.06% |
| **ST-GNN with Temporal Attention (Proposed)** | **Spatial GCN + Temporal Multi-Head Attention** | **0.504** | **1.054** | **36.13%** | **0.0599** | **120.250s** | **+8.68%** |

### 4.2 Key Findings
1. **Superior Accuracy:** The proposed ST-GNN-TA achieved an MAE of **0.504 minutes** (~30.2 seconds average arrival error across all stops), representing an **+8.68% accuracy improvement** over the Historical Average baseline and a **+3.81% improvement** over standard ST-GNN.
2. **Sub-Millisecond Inference:** The inference latency of the proposed model is **0.0599 ms per segment query**, comfortably exceeding real-time requirements (hundreds of queries per second on standard CPU).
3. **Spatial Graph Superiority:** Models with spatial graph awareness (ST-GNN and ST-GNN-TA) significantly outperformed models lacking explicit topological graph embeddings (LSTM and Random Forest).

---

## 5. Software Architecture & Implementation

### 5.1 Technology Stack
- **Backend:** Python 3.13, FastAPI (Async REST API), Uvicorn, SQLAlchemy ORM, SQLite.
- **AI & Deep Learning:** PyTorch 2.9, Scikit-learn, XGBoost, NumPy, Pandas, PyArrow.
- **Frontend Dashboard:** React 18, Vite, Tailwind CSS, Lucide React, Leaflet & React-Leaflet, Recharts.

### 5.2 Project Structure
```
bus-eta-system/
├── backend/
│   ├── app/main.py                    # FastAPI application & lifespan management
│   ├── database/                      # Connection, models.py, seed_data.py
│   ├── routes/                        # auth, buses, driver, prediction, analytics
│   ├── services/
│   │   ├── eta_inference_service.py   # PyTorch ST-GNN-TA inference engine
│   │   └── simulation_service.py      # Real-time GPS movement simulator
│   └── test_api_endpoints.py          # End-to-end verification suite
├── ai_models/
│   ├── preprocessing/data_preprocessor.py # Graph & dataset generator
│   ├── training/                      # models.py, train_all_models.py
│   └── saved_models/                  # Trained PyTorch weights & JSON configs
├── dataset/                           # Astana GTFS & segment_level_data
├── frontend/                          # React + Vite + Tailwind + Leaflet
├── results/                           # Evaluation charts & metrics JSON
├── requirements.txt
├── run_system.py
└── README.md
```

---

## 6. Verification and Deployment Instructions

### 6.1 Prerequisites
- Python 3.10+
- Node.js 18+ and npm

### 6.2 Running the Application
```bash
# 1. Start both Backend & Frontend simultaneously
python run_system.py
```
- Open `http://localhost:5173` in any modern web browser.
- Open `http://localhost:8000/docs` to inspect interactive Swagger REST APIs.
