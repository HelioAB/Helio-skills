# Converged Design Notes — Quota Threshold Alert Webhooks

Target repository: `tests/to-spec/fixtures/repo-code`

## Settled Decisions

1. **Goal**: Notify tenants via **Webhook Delivery** when their metered consumption in a **Quota Window** crosses warning thresholds so they can top up or upgrade before hitting hard rejection.
2. **Thresholds**: Fixed default thresholds at `80%` (`quota.threshold_80`) and `100%` (`quota.threshold_100`) of the plan limit. Custom per-tenant thresholds are out of scope for this iteration.
3. **Deduplication**: Each threshold fires at most once per `(tenantId, windowId, threshold)`. Deduplication state is derived from or recorded alongside the append-only **Usage Ledger** (respecting ADR 0001 — no mutable counters).
4. **Trigger Timing**: Evaluated during `consumeQuota` after a consumption event is accepted and appended to the **Usage Ledger**. If a single consumption event jumps from 70% straight to 105%, emit both `80%` and `100%` alerts in ascending order.
5. **Failure Isolation**: Webhook delivery failures must be caught and logged/returned as non-fatal delivery metadata; they must never fail or roll back the accepted quota consumption.
6. **Payload Shape**: `{ tenantId, windowId, thresholdPercent, used, limit, occurredAt }`.
7. **Out of Scope**: Custom per-tenant threshold configuration UI, retry queues / dead-letter storage, email/Slack channels, and multi-currency billing.
