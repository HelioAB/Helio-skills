# ADR-0001: Append-Only Event Ledger

## Status

Accepted

## Decision

All rate-limit decisions and **Audit Entry** records must be appended to the **Event Ledger** without mutating or deleting prior entries. Derived aggregates (such as current **Rate Bucket** totals) are computed from or snapshotted alongside the ledger rather than updated in place.

## Consequences

- New features recording audit or throttling events must use `appendEvent` instead of mutating shared state tables.
- Exports and queries must read deterministically from the append-only stream.
