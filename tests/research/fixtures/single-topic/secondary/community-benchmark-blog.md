# Running PulseQueue v2.4 in Production: 6 Months of Lessons Learned

- Source Type: Secondary Source (Third-party engineering blog)
- URL: https://blog.acme-infra.example.org/2026/11/pulsequeue-v24-production-notes
- Published: 2026-11-02

## Observed Production Behavior

In our e-commerce order pipeline (2026-05 to 2026-10, 6-node cluster on AWS c7g.2xlarge ARM64, average 4 KB payload):
- Real-world sustained throughput peaked at 112,000 msg/s (lower than official 1 KB lab numbers due to 4 KB payload and TLS 1.3 enabled).
- Enabling `full jitter` prevented thundering-herd spikes during downstream DB failovers, cutting retry storm CPU spikes by roughly 40% compared to fixed 2-second retry intervals we used previously.

## Operational Pitfall

- When `max_attempts` was left at default 5 with `max_backoff_ms = 60,000`, slow downstream outages longer than 4 minutes pushed ~18,000 valid orders into DLQ; we had to build an internal replay CLI because PulseQueue v2.4 does not ship a scheduled DLQ auto-replay policy.
