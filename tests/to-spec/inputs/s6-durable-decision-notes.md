# Converged Design Notes — Quota Burn-Rate Alerts with Cooldown

Target repository: `tests/to-spec/fixtures/repo-code`

## Settled Decisions

1. **Feature**: Add rapid **Burn Rate** detection to `consumeQuota`: if a tenant consumes more than 25% of their monthly **Quota Window** limit within any rolling 1-hour period, emit a `quota.burn_rate_high` **Webhook Delivery**.
2. **Cooldown**: Apply an **Alert Cooldown** of 6 hours per `(tenantId, windowId)` after a `quota.burn_rate_high` notification is emitted so bursty traffic does not flood tenant endpoints.
3. **Cross-Task Policy A (New Durable Decision — not yet in `docs/adr/`)**: Every outbound **Webhook Delivery** across the entire service (existing and future event types) must include a deterministic `idempotency_key` derived from `(tenantId, windowId, eventType, sequenceKey)` so tenant receivers can safely deduplicate at-least-once deliveries.
4. **Cross-Task Policy B (New Durable Decision — not yet in `docs/adr/`)**: Outbound notification channels must stay strictly decoupled from synchronous quota enforcement — any webhook transport failure is isolated and never causes `consumeQuota` to reject or roll back a valid **Usage Ledger** entry.
5. **New Domain Terms (not yet in `docs/GLOSSARY.md`)**:
   - **Burn Rate**: The speed at which a tenant consumes their **Quota Window** budget over a short rolling window (expressed as percentage of window limit per hour).
   - **Alert Cooldown**: Minimum suppression interval after an alert of a given event type fires for a tenant within a **Quota Window**.
6. **Out of Scope**: Tenant-configurable burn-rate ratios, PagerDuty/email transports, and historical burn-rate dashboards.
