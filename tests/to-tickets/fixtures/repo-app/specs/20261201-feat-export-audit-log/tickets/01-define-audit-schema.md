---
id: "01"
title: "Define canonical Audit Entry export shape"
depends_on: []
---

# 01: Define canonical Audit Entry export shape

## What to build

Establish the deterministic projection from **Event Ledger** records into exportable **Audit Entry** rows ordered by `seq`, omitting internal fields.

## References

- [Spec](../spec.md)
- [ADR-0001](../../../docs/adr/0001-append-only-event-log.md)

## Acceptance criteria

- [x] Exported rows include `seq`, `type`, `tenantId`, `routeKey`, and `timestampMs` in deterministic order
- [x] Reading for export never mutates the underlying **Event Ledger**
