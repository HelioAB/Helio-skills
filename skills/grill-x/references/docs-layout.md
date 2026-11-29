# Docs Mode Layout & Location Settling

## Workspace layout

- **Code repository (project root)** — ownership follows **bounded contexts**, not transient discussion topics:
  - **Single context:** `GLOSSARY.md` at the repo root and `docs/adr/` (or an existing `doc/` equivalent) for ADRs.
  - **Multi-context** (clearly separated context subtrees or monorepo packages): `CONTEXT-MAP.md` at the repo root, `docs/adr/` for system-wide / cross-context ADRs, and each bounded context's `GLOSSARY.md` and `adr/` co-located in its source subtree (e.g. `src/<context>/GLOSSARY.md` and `src/<context>/adr/`).
- **Non-project / multi-topic directory** (not a project root): all docs for one topic live under one topic-named base directory `B`: `B/GLOSSARY.md` and `B/adr/`.

Create each file and ADR directory lazily, only on its first actual write.

## Settling locations

Ask before the first write for an unsettled scope, using a standard question block as the first block of the round. Put discovered facts (existing homes, repo/context structure) in its Background.

Locations the user explicitly names (directories or full paths) settle that scope at once with no question asked; naming for one scope never covers another.

### Building the recommendation

Judge structurally from the directory itself — never from ambient `git status`.

A home's scope is the tree it anchors:
- A home inside a topic-named directory covers only that topic.
- A single-context project root home covers every feature and subsystem of that project, same-named modules included.
- A `CONTEXT-MAP.md` covers the contexts it maps; each context's glossary/ADR home covers all work inside that bounded context.
- Words appearing inside a home never widen its scope.

Recommend based on what exists:

- **Existing home covering the current scope** — an existing `GLOSSARY.md`, `CONTEXT-MAP.md`, or legacy `CONTEXT.md`, and/or an existing ADR directory (`docs/adr`, `adr`, `doc/adr`, `decisions`, or context-local `src/<context>/adr/` / `src/<context>/docs/adr/`, case/plural variants holding ADR-shaped files): recommend following each where it lives, continuing its numbering, naming, and filename style (keeping glossary and ADR directory in their own homes when already separate).
- **No home, code repository (project root):** recommend the single-context or multi-context layout above. For single context, include consolidating both under `docs/` (`docs/GLOSSARY.md` + `docs/adr/`) as an option, plus the open option.
- **Existing home not covering the topic (non-project multi-topic directory):** recommend a sibling topic-named subdirectory `B` (`B/GLOSSARY.md` + `B/adr/`), keeping the existing home among the options.
- **Bare topic folder (not a project root):** recommend a topic-named subdirectory `B` (`B/GLOSSARY.md` + `B/adr/`).

## Scope continuity, reopening, and redirects

- In a code repository, do not split one bounded context across multiple glossaries for a new feature or topic — reuse that context's settled `GLOSSARY.md` and ADR directory.
- Reopen the location question only when entering an unsettled bounded context or a new topic in a non-project directory (when in doubt, reopen: one extra block costs less than a silent wrong write), leaving previous scopes' files where they are.
- Within the same scope, a user redirect sends later writes to the new location; offer to move what was already written.
