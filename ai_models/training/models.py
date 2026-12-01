import math
import torch
import torch.nn as nn
import torch.nn.functional as F

class BaselineLSTM(nn.Module):
    """
    Conventional Deep Learning Baseline: LSTM for Sequence ETA Prediction.
    Takes temporal sequence of lag travel times & segment features.
    """
    def __init__(self, input_dim=14, hidden_dim=64, num_layers=2, dropout=0.2):
        super(BaselineLSTM, self).__init__()
        self.lstm = nn.LSTM(
            input_size=input_dim,
            hidden_size=hidden_dim,
            num_layers=num_layers,
            batch_first=True,
            dropout=dropout if num_layers > 1 else 0.0
        )
        self.fc = nn.Sequential(
            nn.Linear(hidden_dim, 32),
            nn.ReLU(),
            nn.Dropout(dropout),
            nn.Linear(32, 1)
        )

    def forward(self, x_seq):
        # x_seq: [Batch, Seq_Len, Feats]
        out, (hn, cn) = self.lstm(x_seq)
        last_hidden = out[:, -1, :]
        eta = self.fc(last_hidden)
        return eta.squeeze(-1)


class GraphConvolution(nn.Module):
    """
    Spatial Graph Convolution layer: H' = sigma(A_norm * H * W + b)
    """
    def __init__(self, in_features, out_features):
        super(GraphConvolution, self).__init__()
        self.weight = nn.Parameter(torch.FloatTensor(in_features, out_features))
        self.bias = nn.Parameter(torch.FloatTensor(out_features))
        self.reset_parameters()

    def reset_parameters(self):
        stdv = 1.0 / math.sqrt(self.weight.size(1))
        self.weight.data.uniform_(-stdv, stdv)
        self.bias.data.uniform_(-stdv, stdv)

    def forward(self, x, adj):
        # x: [Num_Nodes, in_features] or [Batch, in_features]
        # adj: [Num_Nodes, Num_Nodes]
        support = torch.matmul(x, self.weight)
        output = torch.matmul(adj, support) + self.bias
        return output


class StandardSTGNN(nn.Module):
    """
    Conventional Spatio-Temporal Graph Neural Network (ST-GNN).
    Combines Spatial GCN on bus stop topology with 1D Temporal Convolution.
    """
    def __init__(self, num_nodes, node_embed_dim=32, feature_dim=14, gcn_hidden=32, tconv_channels=32):
        super(StandardSTGNN, self).__init__()
        self.num_nodes = num_nodes
        self.node_embedding = nn.Embedding(num_nodes, node_embed_dim)
        
        # Spatial Graph Convolution
        self.gcn1 = GraphConvolution(node_embed_dim, gcn_hidden)
        self.gcn2 = GraphConvolution(gcn_hidden, gcn_hidden)
        
        # Temporal Convolution Block
        self.tconv = nn.Sequential(
            nn.Conv1d(in_channels=feature_dim, out_channels=tconv_channels, kernel_size=2, padding=1),
            nn.ReLU(),
            nn.AdaptiveAvgPool1d(1)
        )
        
        # Regression Head
        self.fc = nn.Sequential(
            nn.Linear(gcn_hidden * 2 + tconv_channels, 64),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(64, 32),
            nn.ReLU(),
            nn.Linear(32, 1)
        )

    def forward(self, u_idx, v_idx, x_seq, adj):
        # 1. Spatial GCN across node graph
        all_nodes = torch.arange(self.num_nodes, device=u_idx.device)
        node_feats = self.node_embedding(all_nodes)
        g_h1 = F.relu(self.gcn1(node_feats, adj))
        g_h2 = F.relu(self.gcn2(g_h1, adj))
        
        # Extract spatial representations for origin and destination stops
        u_emb = g_h2[u_idx] # [Batch, gcn_hidden]
        v_emb = g_h2[v_idx] # [Batch, gcn_hidden]
        spatial_ctx = torch.cat([u_emb, v_emb], dim=-1) # [Batch, gcn_hidden * 2]

        # 2. Temporal 1D Conv
        # x_seq: [Batch, Seq_Len, Feats] -> permute to [Batch, Feats, Seq_Len]
        x_trans = x_seq.transpose(1, 2)
        temp_feat = self.tconv(x_trans).squeeze(-1) # [Batch, tconv_channels]

        # 3. Fusion & Prediction
        combined = torch.cat([spatial_ctx, temp_feat], dim=-1)
        eta = self.fc(combined)
        return eta.squeeze(-1)


class TemporalAttention(nn.Module):
    """
    Multi-Head Temporal Attention Mechanism.
    Dynamically weighs historical time steps and prior segment delays.
    """
    def __init__(self, d_model=64, num_heads=4, dropout=0.1):
        super(TemporalAttention, self).__init__()
        self.num_heads = num_heads
        self.d_model = d_model
        self.d_k = d_model // num_heads

        self.q_linear = nn.Linear(d_model, d_model)
        self.k_linear = nn.Linear(d_model, d_model)
        self.v_linear = nn.Linear(d_model, d_model)
        self.out_proj = nn.Linear(d_model, d_model)
        self.dropout = nn.Dropout(dropout)
        self.layer_norm = nn.LayerNorm(d_model)

    def forward(self, x):
        # x: [Batch, Seq_Len, d_model]
        residual = x
        batch_size, seq_len, _ = x.size()

        Q = self.q_linear(x).view(batch_size, seq_len, self.num_heads, self.d_k).transpose(1, 2)
        K = self.k_linear(x).view(batch_size, seq_len, self.num_heads, self.d_k).transpose(1, 2)
        V = self.v_linear(x).view(batch_size, seq_len, self.num_heads, self.d_k).transpose(1, 2)

        # Scaled Dot-Product Attention
        scores = torch.matmul(Q, K.transpose(-2, -1)) / math.sqrt(self.d_k)
        attn_weights = F.softmax(scores, dim=-1)
        attn_weights = self.dropout(attn_weights)

        context = torch.matmul(attn_weights, V) # [Batch, num_heads, Seq_Len, d_k]
        context = context.transpose(1, 2).contiguous().view(batch_size, seq_len, self.d_model)
        output = self.out_proj(context)
        return self.layer_norm(output + residual), attn_weights


class ProposedSTGNNWithTemporalAttention(nn.Module):
    """
    PROPOSED MODEL:
    Spatio-Temporal Graph Neural Network with Temporal Attention (ST-GNN-TA).
    
    Architecture Highlights:
    1. Spatial Topology: Graph Convolution over Road Network Adjacency with Edge Distance weights.
    2. Node Encodings: Origin & Destination corridor representations with neighboring stop aggregation.
    3. Temporal Sequence: Recurrent GRU Temporal Encoder across historical segment travel times.
    4. Multi-Head Temporal Attention: Selectively attends to critical historical congestion shocks.
    5. Spatio-Temporal Gated Fusion & Deep Residual ETA Regression Head.
    """
    def __init__(self, num_nodes, node_embed_dim=48, feature_dim=14, gcn_dim=48, temp_dim=64, num_heads=4):
        super(ProposedSTGNNWithTemporalAttention, self).__init__()
        self.num_nodes = num_nodes
        
        # 1. Spatial Graph Encoder
        self.node_embed = nn.Embedding(num_nodes, node_embed_dim)
        self.gcn1 = GraphConvolution(node_embed_dim, gcn_dim)
        self.gcn2 = GraphConvolution(gcn_dim, gcn_dim)
        self.spatial_norm = nn.LayerNorm(gcn_dim * 2)

        # 2. Temporal Sequence Encoder
        self.feature_proj = nn.Linear(feature_dim, temp_dim)
        self.temporal_gru = nn.GRU(temp_dim, temp_dim, batch_first=True, num_layers=2, bidirectional=False)

        # 3. Temporal Attention Block
        self.temp_attention = TemporalAttention(d_model=temp_dim, num_heads=num_heads, dropout=0.1)

        # 4. Spatio-Temporal Gating & Cross-Fusion
        self.fusion_gate = nn.Sequential(
            nn.Linear(gcn_dim * 2 + temp_dim, temp_dim),
            nn.Sigmoid()
        )
        self.fusion_proj = nn.Linear(gcn_dim * 2 + temp_dim, temp_dim)

        # 5. Deep Residual Regression Head
        self.regressor = nn.Sequential(
            nn.Linear(temp_dim, 64),
            nn.GELU(),
            nn.Dropout(0.15),
            nn.Linear(64, 32),
            nn.GELU(),
            nn.Linear(32, 1)
        )

    def forward(self, u_idx, v_idx, x_seq, adj):
        """
        u_idx: Origin Stop Node Indices [Batch]
        v_idx: Destination Stop Node Indices [Batch]
        x_seq: Temporal Sequence Features [Batch, Seq_Len, Feats]
        adj:   Normalized Spatial Adjacency Matrix [Num_Nodes, Num_Nodes]
        """
        # A. Spatial Graph Aggregation
        all_nodes = torch.arange(self.num_nodes, device=u_idx.device)
        init_emb = self.node_embed(all_nodes)
        h_spatial1 = F.gelu(self.gcn1(init_emb, adj))
        h_spatial2 = F.gelu(self.gcn2(h_spatial1, adj))
        
        # Spatial representation of segment (u -> v)
        u_rep = h_spatial2[u_idx]
        v_rep = h_spatial2[v_idx]
        spatial_context = self.spatial_norm(torch.cat([u_rep, v_rep], dim=-1)) # [Batch, gcn_dim*2]

        # B. Temporal Sequence Encoding
        proj_seq = F.gelu(self.feature_proj(x_seq)) # [Batch, Seq_Len, temp_dim]
        gru_out, _ = self.temporal_gru(proj_seq)     # [Batch, Seq_Len, temp_dim]

        # C. Temporal Attention Mechanism
        attended_seq, attn_weights = self.temp_attention(gru_out) # [Batch, Seq_Len, temp_dim]
        # Pool temporal context (latest step enriched by attention)
        temporal_context = attended_seq[:, -1, :] # [Batch, temp_dim]

        # D. Spatio-Temporal Gated Fusion
        concat_st = torch.cat([spatial_context, temporal_context], dim=-1)
        gate = self.fusion_gate(concat_st)
        projected_st = self.fusion_proj(concat_st)
        fused_st = gate * projected_st + (1.0 - gate) * temporal_context

        # E. Regression Output (ETA in minutes)
        eta_pred = self.regressor(fused_st)
        return eta_pred.squeeze(-1), attn_weights
