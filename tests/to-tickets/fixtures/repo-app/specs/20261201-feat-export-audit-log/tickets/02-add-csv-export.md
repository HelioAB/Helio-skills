---
id: "02"
title: "Add CSV export for Audit Entries"
depends_on: ["01"]
---

# 02: Add CSV export for Audit Entries

## What to build

Allow callers to export a tenant's **Audit Entry** projection as RFC 4180 CSV with a header row and properly escaped values.

## References

- [Spec](../spec.md)

## Acceptance criteria

- [ ] Exporting a non-empty ledger produces a header row followed by one row per matching **Audit Entry**
- [ ] Values containing commas or quotes are escaped cleanly according to RFC 4180
