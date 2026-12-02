# Domain Modeling

Actively build and sharpen the project's domain model as you interview: challenge terms, probe edge cases, and surface contradictions as standard question blocks.

## During the session

### Challenge against the glossary

When the user uses a term that conflicts with the existing language in `GLOSSARY.md`, call it out immediately. "Your glossary defines 'cancellation' as X, but you seem to mean Y. Which is it?"

### Sharpen fuzzy language

When the user uses vague or overloaded terms, propose a precise canonical term. "You're saying 'account': do you mean the Customer or the User? Those are different things."

### Discuss concrete scenarios

When domain relationships are being discussed, stress-test them with specific scenarios. Invent scenarios that probe edge cases and force the user to be precise about the boundaries between concepts.

### Cross-reference with code

When the user states how something works, check whether the code agrees. If you find a contradiction, surface it: "Your code cancels entire Orders, but you just said partial cancellation is possible. Which is right?"

## Writing formats (load on demand)

- **Glossary & glossary map:** before the first write to `GLOSSARY.md`, `GLOSSARY-MAP.md` (or legacy `CONTEXT-MAP.md`), or any `docs/domains/<ctx>/GLOSSARY.md` (or legacy flat `docs/domains/<ctx>.md`), read [GLOSSARY-FORMAT.md](./GLOSSARY-FORMAT.md).
- **ADRs (fast-filter, then offer):** offer an ADR only when a settled decision is **hard to reverse**, **surprising without context**, and **the result of a real trade-off** — if any criterion is missing, skip it. Before offering or writing a qualifying ADR, read [ADR-FORMAT.md](./ADR-FORMAT.md).
