# ADR Format

## Naming and placement

Write ADRs into the settled ADR directory using sequential numbering (`0001-slug.md`, `0002-slug.md`, …). Scan the target directory for the highest existing number and increment by one; numbering is independent per directory, and an existing directory's numbering and naming style is continued, not replaced.

Route by blast radius across the settled ADR directories:
- **System ADR directory** (default `docs/adr/`): architectural shape, cross-context integration patterns, cross-context data ownership, and repo-wide technology or compliance constraints.
- **Context / Package ADR directory** (multi-context monolith: `docs/domains/<ctx>/adr/`; Monorepo: `<pkg>/docs/adr/`): decisions whose trade-offs and blast radius stay inside that single bounded context.

A single-context monolith uses a single `docs/adr/` directory. Both multi-context monoliths and Monorepos route by blast radius between the global `docs/adr/` and context/package-local ADR directories by default — while legacy repos with an established single `docs/adr/` (or other existing ADR directories) are followed as found.

## Template

```md
# {Short title of the decision}

{1-3 sentences: what's the context, what did we decide, and why.}
```

That's it. An ADR can be a single paragraph. The value is in recording *that* a decision was made and *why*, not in filling out sections.

## Optional sections

Only include these when they add genuine value. Most ADRs won't need them.

- **Status** frontmatter (`proposed | accepted | deprecated | superseded by ADR-NNNN`; prefix the relative path for cross-directory references when multiple ADR directories are settled, e.g. `superseded by docs/domains/ordering/adr/0003-slug.md` or `superseded by packages/auth/docs/adr/0003-slug.md`): useful when decisions are revisited
- **Considered Options**: only when the rejected alternatives are worth remembering
- **Consequences**: only when non-obvious downstream effects need to be called out

## When to offer an ADR

All three must be true; skip if any criterion fails:

1. **Hard to reverse**: the cost of changing your mind later is meaningful
2. **Surprising without context**: a future reader will look at the code and wonder "why on earth did they do it this way?"
3. **The result of a real trade-off**: there were genuine alternatives and you picked one for specific reasons

### What qualifies

- **Architectural shape.** "We're using a monorepo." "The write model is event-sourced, the read model is projected into Postgres."
- **Integration patterns between contexts.** "Ordering and Billing communicate via domain events, not synchronous HTTP."
- **Technology choices that carry lock-in.** Database, message bus, auth provider, deployment target. Not every library: just the ones that would take a quarter to swap out.
- **Boundary and scope decisions.** "Customer data is owned by the Customer context; other contexts reference it by ID only." The explicit no-s are as valuable as the yes-s.
- **Deliberate deviations from the obvious path.** "We're using manual SQL instead of an ORM because X." Anything where a reasonable reader would assume the opposite. These stop the next engineer from "fixing" something that was deliberate.
- **Constraints not visible in the code.** "We can't use AWS because of compliance requirements." "Response times must be under 200ms because of the partner API contract."
- **Rejected alternatives when the rejection is non-obvious.** If you considered GraphQL and picked REST for subtle reasons, record it; otherwise someone will suggest GraphQL again in six months.
