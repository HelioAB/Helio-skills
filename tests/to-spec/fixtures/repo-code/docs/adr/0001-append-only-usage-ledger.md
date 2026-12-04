# Append-Only Usage Ledger

All metered consumption must be persisted as immutable events in the **Usage Ledger** and aggregated per **Quota Window**. Do not introduce mutable in-place usage counter columns, because auditability and idempotent replay depend on immutable event history.
