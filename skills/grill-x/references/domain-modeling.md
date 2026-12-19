# Domain Modeling

## During the session

Actively test the domain model as you investigate. Apply the entry Protocol to each finding. Raise a standard question block only when the distinction affects the current decision and still needs the user's judgment.

- **Check the glossary.** Compare usage with existing definitions. Identify what would change under each reading of a conflicting term.
- **Sharpen fuzzy language.** Use context to resolve overloaded words and suggest precise terms. For example, distinguish the paying customer from the signed-in user when deciding who can cancel.
- **Test relationships.** Construct concrete edge cases. If an order contains two items, would cancelling one also cancel the other? Check whether that distinction matters to the goal.
- **Cross-check code.** Verify claims against the implementation. Separate evidence about current behavior from intent about future behavior.

## Writing formats (load on demand)

- **Glossary & glossary map:** before the first write to `GLOSSARY.md`, `GLOSSARY-MAP.md` (or legacy `CONTEXT-MAP.md`), or any `docs/domains/<ctx>/GLOSSARY.md` (or legacy flat `docs/domains/<ctx>.md`), read [GLOSSARY-FORMAT.md](./GLOSSARY-FORMAT.md).
- **ADRs (fast-filter, then offer):** offer an ADR only when a settled decision is **hard to reverse**, **surprising without context**, and **the result of a real trade-off** — if any criterion is missing, skip it. Before offering or writing a qualifying ADR, read [ADR-FORMAT.md](./ADR-FORMAT.md).
