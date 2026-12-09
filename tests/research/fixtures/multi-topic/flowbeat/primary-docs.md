# FlowBeat v1.8 Official Documentation

- Source Type: Primary Source (First-party official documentation)
- Canonical URL: https://docs.flowbeat.example.dev/v1.8/overview
- Release Version: v1.8.4 (2026-10-01)

## Core Characteristics

- Implementation Language: Rust 1.82
- Transport Protocol: gRPC + HTTP/3 (QUIC optional)
- License: MIT
- Official Benchmark (3-node cluster, 4 vCPU / 16 GB RAM, embedded Raft + RocksDB, v1.8.4): 48,000 scheduled tasks/sec; P99 dispatch jitter 12 ms.
- Persistence: Embedded Raft consensus with RocksDB local storage (no external DB required).

## Enterprise Disaster Recovery

- Documented RTO: < 8 seconds within single region (3-node Raft leader election).
- RPO, cross-region failover time, and audit log retention: Not specified in v1.8 official documentation.
