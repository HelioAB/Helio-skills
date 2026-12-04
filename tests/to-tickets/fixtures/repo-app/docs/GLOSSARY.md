# Domain Glossary

- **Rate Bucket**: A fixed-window counter scope identified by `(tenantId, routeKey, windowStart)`.
- **Audit Entry**: An immutable record emitted when a tenant hits a rate limit or exports usage data.
- **Event Ledger**: The append-only log storing all **Audit Entry** and rate-limit decision records.
