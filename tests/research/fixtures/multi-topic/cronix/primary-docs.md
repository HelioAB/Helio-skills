# Cronix v3.2 Official Documentation

- Source Type: Primary Source (First-party official documentation)
- Canonical URL: https://docs.cronix.example.dev/v3.2/overview
- Release Version: v3.2.1 (2026-08-20)

## Core Characteristics

- Implementation Language: Go 1.23
- Transport Protocol: gRPC + HTTP/2
- License: Apache-2.0
- Official Benchmark (3-node cluster, 4 vCPU / 16 GB RAM, PostgreSQL 16 backend, v3.2.1): 12,500 scheduled tasks/sec; P99 dispatch jitter 45 ms.
- Persistence: PostgreSQL 15+ or MySQL 8.0+ (row-level locking).

## Enterprise Disaster Recovery

- Documented RPO: 0 seconds when deployed with synchronous PostgreSQL streaming replication.
- RTO, cross-region failover time, and audit log retention period: Not published in v3.2 official documentation.
