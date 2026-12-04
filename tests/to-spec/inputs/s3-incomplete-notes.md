# Rough Notes — Webhook Signing & Retry Support (Incomplete)

Target repository: `tests/to-spec/fixtures/repo-code`

## Background

We want outbound **Webhook Delivery** calls to be more reliable and verifiable by tenant servers.

## Open / Unsettled Items

- Signing scheme: not yet decided whether to use HMAC-SHA256 with a shared per-tenant secret or asymmetric Ed25519 keys, or which HTTP header format to adopt.
- Retry policy: undecided how many retry attempts, backoff curve, and which HTTP status codes count as retryable vs terminal.
- Secret rotation: unclear whether dual-active secrets during rotation are required in v1 or deferred.
- Persistence: undecided whether retry state is stored in memory, in an append-only event log, or delegated to an external queue.
