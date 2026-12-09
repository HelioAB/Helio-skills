# TickMesh v4.0 Official Documentation

- Source Type: Primary Source (First-party official documentation)
- Canonical URL: https://docs.tickmesh.example.dev/v4.0/overview
- Release Version: v4.0.2 (2026-09-30)

## Core Characteristics

- Implementation Language: Java 21 (Virtual Threads)
- Transport Protocol: HTTP/1.1 + gRPC
- License: BSL-1.1 (converts to Apache-2.0 after 3 years)
- Official Benchmark (3-node cluster, 4 vCPU / 16 GB RAM, etcd + PostgreSQL 16, v4.0.2): 22,000 scheduled tasks/sec; P99 dispatch jitter 28 ms.
- Persistence: etcd for lease coordination + PostgreSQL 16 for task history.

## Enterprise Disaster Recovery

- Audit log retention: Configurable up to 365 days in Enterprise edition (v4.0.2).
- RPO, RTO, and cross-region failover time: Not published in v4.0.2 official documentation.
