# GLOSSARY.md Format

## Structure

```md
# {Context Name}

{One or two sentence description of what this context is and why it exists.}

## Language

**Order**:
A confirmed request from a **Customer** to purchase one or more items.
_Avoid_: Purchase, transaction

**Invoice**:
A request for payment for an **Order**, sent to its **Customer** after delivery.
_Avoid_: Bill, payment request

**Customer**:
A person or organization that places an **Order**.
_Avoid_: Client, buyer, account
```

## Rules

- **Be opinionated.** When multiple words exist for the same concept, pick the best one and list the others under `_Avoid_`.
- **Keep definitions tight.** One or two sentences max. Define what it IS, not what it does.
- **No implementation details.** `GLOSSARY.md` is a glossary and nothing else — never a spec, scratch pad, or repository for implementation decisions.
- **Bold other glossary terms inside a definition.** When a definition mentions another term, write it as `**Order**`, and let the sentence around it say how the two relate.
- **Only include domain terms specific to this context.** General programming concepts (timeouts, error types, utility patterns) do not belong even if used extensively.
- **Group terms under subheadings** when natural clusters emerge; a flat list is fine for a single cohesive area.

## GLOSSARY-MAP.md (multi-context repos)

Lists each bounded context, a relative link to that context's glossary, and how contexts relate. In a multi-context monolith each context's glossary is a `docs/domains/<ctx>/GLOSSARY.md` file, structured exactly like the `GLOSSARY.md` template above:

```md
# Glossary Map

## Contexts

- [Ordering](./domains/ordering/GLOSSARY.md): receives and tracks customer orders
- [Billing](./domains/billing/GLOSSARY.md): generates invoices and processes payments
- [Fulfillment](./domains/fulfillment/GLOSSARY.md): manages warehouse picking and shipping

## Relationships

- **Ordering → Fulfillment**: Ordering emits `OrderPlaced` events; Fulfillment consumes them to start picking
- **Fulfillment → Billing**: Fulfillment emits `ShipmentDispatched` events; Billing consumes them to generate invoices
- **Ordering ↔ Billing**: Shared types for `CustomerId` and `Money`
```

In a Monorepo, the root `docs/GLOSSARY-MAP.md` links to each package's `<pkg>/docs/GLOSSARY.md` instead.
