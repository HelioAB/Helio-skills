# PulseQueue Retry & Dead-Letter Specification (PQ-RFC-012)

- Source Type: Primary Source (First-party protocol specification)
- Canonical URL: https://docs.pulsequeue.example.dev/v2.4/specs/pq-rfc-012
- Applies To: PulseQueue >= v2.3.0 (verified for v2.4.0)

## Retry Policy

When a consumer fails to acknowledge a message within `visibility_timeout_ms` or returns `NACK`:
1. Retry counter increments atomically on the partition leader.
2. Backoff delay follows capped exponential backoff with full jitter:
   `delay = random(0, min(max_backoff_ms, base_backoff_ms * 2^(attempt - 1)))`
3. Default parameters: `base_backoff_ms = 500`, `max_backoff_ms = 60,000`, `max_attempts = 5`.

## Dead-Letter Queue (DLQ) Routing

- Trigger condition: `attempt > max_attempts` OR consumer returns non-retryable error code `ERR_POISON_PAYLOAD`.
- DLQ message retains original `message_id`, `first_enqueued_at`, `failure_reason`, and `last_consumer_id`.
- Retention in DLQ defaults to 14 days (configurable up to 90 days in v2.4.0).
- Ordering guarantee: FIFO order is NOT preserved once a message enters retry or DLQ.
