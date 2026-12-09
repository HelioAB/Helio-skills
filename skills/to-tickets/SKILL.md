---
name: to-tickets
description: Break a local plan, local spec, or the current conversation into dependency-ordered local Markdown tickets (one file per ticket with static id/title/depends_on frontmatter). Supports an explicit auto mode (auto or --auto argument) to skip the routine breakdown quiz while preserving all input gates, overwrite protection, and self-checks. Pure local and self-contained. Use ONLY when the user explicitly invokes to-tickets by name (e.g. /to-tickets, $to-tickets, /to-tickets auto, or $to-tickets --auto).
disable-model-invocation: true
---

# To Tickets

Break a local plan, a local spec, or the current conversation into standalone local Markdown **Tickets** in topological dependency order. Pure local and self-contained: never fetch remote URLs, publish to external trackers, or depend on other skills.

## Execution Modes

- **Default (interactive) mode**: active whenever neither `auto` nor `--auto` is passed. All steps and interactive confirmations run unchanged.
- **Auto mode**: active **only** when the invocation arguments contain the standalone token `auto` or `--auto` (case-insensitive, in any position — e.g. `/to-tickets auto path/to/spec.md` or `$to-tickets path/to/spec.md --auto`; never match substrings inside file paths or filenames).
  - **Never activate implicitly** from natural language in the conversation context.
  - **What auto mode skips**: only the routine pre-write breakdown quiz in Step 3.
  - **Hard-stop gates that remain strictly enforced in auto mode**: remote-link/external-issue refusal and unsettled-plan/blocking-ambiguity stop under `Inputs`, existing-ticket protection (**Overwrite / Append / Relocate**) in Step 5, and stopping on unresolvable self-check conflicts in Step 6.

## Inputs

Accept exactly two inputs:

1. the current conversation, or
2. a local file path (plan or spec) — read its full contents yourself.

- **Remote links / external issues (hard-stop gate in both default and auto modes):** explain the pure-local boundary, decline, and instruct the user to download or export the material to a local Markdown file first.
- **Unsettled plan (hard-stop gate in both default and auto modes):** if the underlying plan is not settled yet — or if drafting surfaces a blocking ambiguity or contradiction that prevents defining slice boundaries or **Blocking Edges** — say so and stop. Do not run a requirements interview or draft a spec (`grill-x` and `to-spec` own that).

## Process

### 1. Explore the codebase and domain docs (as needed)

Inside a code repository, when the conversation does not already cover the actual code state, read the relevant code, project docs, glossary, and ADRs first so **Tickets** use canonical terminology and respect settled architecture constraints.

Identify **Prefactoring** opportunities — behavior-preserving preparatory cleanup that makes subsequent slices smaller and safer — and place them at the front of the dependency chain.

### 2. Draft slices and the dependency graph

**Vertical Slices by default:**

- **Narrow, complete, end-to-end:** cut across every layer or artifact the behavior actually touches — never a horizontal single-layer change.
- **Match the repo's real shape:** schema to UI in a web app, argument parsing to output in a CLI, public API to tests in a library, file content to validation in a scripts/docs/skill repo.
- **Self-contained & right-sized:** demoable or verifiable on its own, sized for a single agent with a fresh context window.
- **Anti-staleness:** describe behavior and verifiable acceptance criteria from the user's or caller's perspective — no layer-by-layer implementation list, stale-prone file paths, or code snippets. *Exception:* when a prototype encodes a decision more precisely than prose (a state machine, reducer, schema, or type shape), inline only that trimmed decision fragment and briefly note it came from a prototype.

**Wide Refactor exception (Expand–Contract).** For mechanical codebase-wide changes (e.g. renaming a shared symbol or public schema/column) where no single **Vertical Slice** can land green, sequence as **Expand–Contract**:

1. `expand` — add the new form beside the old, keeping everything green;
2. migration batches — migrate callers per package or directory, each batch its own **Ticket** blocked by `expand`, staying green batch by batch;
3. `contract` — delete the old form once no caller remains, blocked by every migration batch.

If individual batches cannot stay green alone, keep the sequence, note in the body that batches integrate together before verification, and add one final integration-verification **Ticket** blocked by all batches (still do not encode a branching model or `branch` field).

**Blocking Edges and Frontier.** Declare a **Blocking Edge** only where one **Ticket** genuinely gates another. **Tickets** with no blockers form the initial **Frontier** and can start in parallel.

### 3. Quiz the user before writing (Skipped in Auto Mode)

- *Default mode*: before writing any file, present the proposed breakdown as a numbered list in topological order (blockers first), showing `id`, `title`, `depends_on`, and the end-to-end behavior delivered.

  Ask:

  - Is the granularity right — too coarse or too fine?
  - Is every **Blocking Edge** genuinely gating?
  - Should any **Tickets** be merged or split further?

  If the target directory (step 4) or existing-file handling (step 5) also needs user confirmation and is already known, you may bundle those questions into this turn. Iterate until the user explicitly approves; never write on silent or implied approval.
- *Auto mode*: skip this interactive quiz and proceed directly to Step 4. The full topological breakdown summary will be reported in your final reply after writing in Step 6.

### 4. Resolve the target directory

Resolve the output directory in strict priority order:

1. an output path explicitly given in this invocation;
2. inferred from the input spec path together with the **Entry File** (`AGENTS.md` or `CLAUDE.md`) and repo layout — e.g. `<dir>/spec.md` with a sibling `tickets/` convention resolves to `<dir>/tickets/`;
3. a default path or pattern declared in the **Entry File** — if it contains placeholders (e.g. `specs/<id>-<type>-<slug>/tickets/`) and no concrete directory exists yet:
   - *Default mode*: confirm the concrete name before writing;
   - *Auto mode*: instantiate the placeholders automatically using the topic/feature slug (never write to `.scratch/`);
4. otherwise:
   - *Default mode*: ask the user, recommending the repo's existing `specs/` naming style or `specs/<feature-slug>/tickets/` if none exists. Never recommend `.scratch/`.
   - *Auto mode*: instantiate a concrete directory automatically — match the repo's existing `specs/` naming style if one exists, otherwise default to `specs/<feature-slug>/tickets/`. Never write to `.scratch/`.

### 5. Handle existing tickets in the target directory (Hard-Stop Gate)

Check whether the target directory already contains ticket files (`<NN>-<slug>.md`). This is a **hard-stop gate in both default and auto modes**: if non-empty, always pause and offer exactly three options:

1. **Overwrite** — clear and replace existing tickets;
2. **Append** — read existing `id`s and titles, number new tickets from max `id` + 1, and allow `depends_on` to reference existing `id`s;
3. **Relocate** — write to a different directory.

If existing tickets show progress — checked acceptance items (`- [x]`) or a project-specific status marked done/in progress — call this out explicitly so progress is not overwritten by accident.

### 6. Self-check, then write

Verify the entire set before writing:

- `id`s are unique and ordered topologically (blockers first);
- every `depends_on` target exists (within the new set on overwrite, or existing ∪ new on append);
- the dependency graph is a DAG (no cycles);
- every file conforms to the **Ticket file contract** below.

- *Default mode*: if any check fails, do not write any file — report the issue and resolve it with the user first. Once all checks pass, write the files and report each written path on its own line.
- *Auto mode*: if any check fails, fix the issue in memory and re-run the full self-check before writing; only if an unresolvable conflict remains, stop immediately and report it — never write failing **Tickets** to disk. Once all checks pass, write the files directly and report the full set in topological order in your final reply: each **Ticket**'s `id`, `title`, `depends_on`, end-to-end behavior summary, and written file path.

## Ticket file contract

### Naming and language

- Strictly one file per **Ticket** (never a single combined file): `<NN>-<slug>.md` (two-digit zero-padded number matching `id` + kebab-case English slug).
- Ticket titles and bodies follow the language of the current conversation or input spec.

### YAML frontmatter

```yaml
---
id: "02"
title: "Short descriptive title"
depends_on: ["01"]
---
```

- `id`: quoted two-digit zero-padded string (`"01"`, `"02"`, …) to prevent YAML parsers from coercing to integer.
- `title`: short, readable summary.
- `depends_on`: single source of truth for **Blocking Edges**; root **Tickets** must write `depends_on: []` explicitly (never omit).
- Never add `status` or `branch` by default.
- **Entry File extensions:** if the **Entry File** explicitly declares extra ticket frontmatter fields (e.g. `status`, `branch`, `owner`, `area`), merge them as declared; otherwise output only the three fields above — never guess or invent fields.

### Body template

```markdown
# <NN>: <Title>

## What to build

End-to-end behavior from the user's or caller's perspective (following the anti-staleness rule above).

## References

- [Spec](../spec.md)
- [ADR-0001](../../../docs/domains/<ctx>/adr/0001-example.md)

## Acceptance criteria

- [ ] Verifiable criterion 1
- [ ] Verifiable criterion 2
```

- Fix H1 as `# <NN>: <Title>` so previews that hide frontmatter stay readable.
- **References** is optional: include only when split from a local spec or constrained by specific ADRs/glossary, using lightweight relative links (no copied prose). Omit the section when drafting purely from conversation with no local reference docs.
- Never put `Blocked by` or `Status` in the body.
