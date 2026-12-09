# PulseQueue v2.4 Official Documentation

- Source Type: Primary Source (First-party official documentation)
- Canonical URL: https://docs.pulsequeue.example.dev/v2.4/overview
- Release Version: v2.4.0 (released 2026-09-15)

## Architecture

PulseQueue v2.4 uses a single-writer WAL (Write-Ahead Log) per partition with an in-memory index ring. Each broker node supports up to 4,096 partitions on Linux x86_64 with kernel >= 6.1.

## Throughput Benchmark (Official Lab)

Measured on 3-node cluster (8 vCPU, 32 GB RAM, NVMe SSD, 1 KB payload, replication factor = 3, ack=quorum, v2.4.0):
- Sustained publish throughput: 185,000 msg/s
- P99 end-to-end delivery latency: 14.2 ms
- Memory overhead per active partition: 1.8 MB

## Default Configuration Limits

- `max_message_bytes`: 1,048,576 (1 MiB)
- `visibility_timeout_ms`: 30,000 ms (range: 1,000 ms to 3,600,000 ms)
- `max_in_flight_per_consumer`: 256
