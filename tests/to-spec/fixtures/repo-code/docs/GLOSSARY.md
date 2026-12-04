# Quota & Billing Glossary

## Language

**Quota Window**:
The fixed billing period (for example, monthly UTC calendar cycle) over which a tenant's metered usage is accumulated against their plan limit.
_Avoid_: billing bucket, rate interval

**Usage Ledger**:
The append-only log of metered usage events recorded per tenant and **Quota Window**; current consumption is derived from ledger entries rather than mutable counters.
_Avoid_: usage counter table, balance column

**Grace Allowance**:
A short soft-overage buffer permitted after a tenant hits 100% of their **Quota Window** limit so transient spikes do not immediately cause hard rejections.
_Avoid_: soft overage buffer, temporary bypass

**Webhook Delivery**:
An asynchronous outbound HTTP notification dispatched to a tenant's configured endpoint when a lifecycle event occurs.
_Avoid_: callback ping, alert push
