# Docs Mode Layout & Location Settling

## Workspace layout

- **Code repository (project root)** — all persistent docs under `docs/`, fractally at every level; ownership follows **bounded contexts**, not transient discussion topics:
  - **Single-context monolith:** `docs/GLOSSARY.md` + `docs/adr/`.
  - **Multi-context monolith:** `docs/GLOSSARY-MAP.md` + `docs/adr/` for global/cross-context ADRs + one mirrored directory `docs/domains/<ctx>/` per bounded context (named by the context slug, e.g. `docs/domains/ordering/`), containing `docs/domains/<ctx>/GLOSSARY.md` (context glossary) and `docs/domains/<ctx>/adr/` (context-local ADRs, independently numbered and routed by blast radius).
  - **Monorepo** (`packages/`/`apps/` with per-package manifests): root `docs/GLOSSARY-MAP.md` + `docs/adr/` for the cross-package scope; each package `<pkg>/docs/GLOSSARY.md`, with `<pkg>/docs/adr/` for package-local ADRs when needed.
- **Non-project / multi-topic directory** (not a project root): all docs for one topic live under one topic-named base directory `B`: `B/GLOSSARY.md` and `B/adr/`. Declarations never apply here.

Repo form: context subtrees or modules inside one product — as well as skill/plugin collection repos whose individual units must stay clean of development-time docs (logical colocation under `docs/domains/<name>/`) → multi-context monolith; per-package manifests under `packages/` or `apps/` → Monorepo; unsure → fold into the location question.

Create each file and ADR directory lazily, only on its first actual write.

Legacy names are homes, not errors: `CONTEXT-MAP.md` is the old name of `GLOSSARY-MAP.md`; the flat `docs/domains/<ctx>.md` layout (with a single `docs/adr/`), facade-style sites (root-level `GLOSSARY.md`, context glossaries co-located in source subtrees), and any other established layout are existing homes — follow them where they live, continuing their numbering, naming, and filename style. The `docs/` rows above are greenfield defaults only.

## Settling locations

Before the first write for a scope, run it through this matrix. When a question block is needed, it is the first block of the round, with discovered facts (existing homes, repo/context structure) in its Background. A location the user explicitly names settles that scope at once; naming for one scope never covers another.

| Situation | Behavior |
| --- | --- |
| Declared — a path/structure-level match in `AGENTS.md`/`CLAUDE.md` | Settle at the declared location automatically, no question. |
| Undeclared + exactly one unambiguous covering home | Follow it: one-line announcement, no question, no declaration written. |
| Undeclared + no home | Ask once, recommending the `docs/` row matching the repo's form; a path the user explicitly names also settles. A settling here triggers a declaration write (see Declaration writes). |
| Competing homes, coverage unclear, or declaration contradicting the home on disk | Question block; recommend following what exists; present the contradiction honestly. |

Declaration detection scans **both** `AGENTS.md` and `CLAUDE.md` for path/structure-level matches — `docs/GLOSSARY.md`, `docs/adr/`, `GLOSSARY-MAP.md`, `domains/`, and equivalents. Abstract mentions ("keep docs in `docs/`") do not count. Detection stays deliberately wider than the declaration templates: a handwritten declaration in any wording counts.

Following an existing home never writes a declaration: the structure is already on disk; you are following the repo owner's earlier decision, not settling now; the structure itself is the single source of truth, and a second written one only drifts.

Half-covered repos (e.g. a glossary home but no ADR home): each unformed home type runs its own matrix cell; when one settles, the declaration records the final location of both home types via the single-slot template.

### Building the recommendation

Judge structurally from the directory itself — never from ambient `git status`.

A home's scope is the tree it anchors:
- A home inside a topic-named directory covers only that topic.
- A single-context project root home covers every feature and subsystem of that project, same-named modules included.
- A `GLOSSARY-MAP.md` covers the contexts it maps; each context's glossary/ADR home covers all work inside that bounded context.
- Words appearing inside a home never widen its scope.

Recommend based on what exists:

- **Existing home covering the current scope** — an existing `GLOSSARY.md`, `GLOSSARY-MAP.md`, or legacy `CONTEXT-MAP.md`/`CONTEXT.md`, and/or an existing ADR directory (`docs/adr`, `adr`, `doc/adr`, `decisions`, context-local `docs/domains/<ctx>/adr/` / `src/<context>/adr/` / `src/<context>/docs/adr/`, package-local `<pkg>/docs/adr/`, case/plural variants holding ADR-shaped files): recommend following each where it lives (keeping glossary and ADR directory in their own homes when already separate).
- **No home, code repository (project root):** recommend the `docs/` row matching the repo's form, plus the open option.
- **Non-project directory (bare or with homes not covering this topic):** recommend a topic-named subdirectory `B` (`B/GLOSSARY.md` + `B/adr/`), keeping any existing unrelated home among the options.

## Declaration writes (load on demand)

When an ask-once settling creates a new home in a code repository (no prior declaration, no prior home), read [declaration-templates.md](./declaration-templates.md) before writing the declaration at the start of the next turn. Report the write in one line.

## Scope continuity, reopening, and redirects

- In a code repository, do not split one bounded context across multiple glossaries for a new feature or topic — reuse that context's settled glossary (`GLOSSARY.md` or `docs/domains/<ctx>/GLOSSARY.md`) and ADR directory (e.g. `docs/domains/<ctx>/adr/` or the settled legacy home).
- Reopen the location question only when entering an unsettled bounded context or a new topic in a non-project directory (when in doubt, reopen: one extra block costs less than a silent wrong write), leaving previous scopes' files where they are.
- Within the same scope, a user redirect sends later writes to the new location; offer to move what was already written.
