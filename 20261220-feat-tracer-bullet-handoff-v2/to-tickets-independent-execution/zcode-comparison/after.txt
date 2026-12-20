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

Accept either source:

1. the settled plan in the current conversation, or
2. a local file path (plan or spec) — read its full contents yourself.

For an independent spec handoff, use only the spec and repository materials it declares accessible. Never rely on remembered discussion. On replanning, combine the original scope with verified results and any explicitly supplied new decisions. Write only local ticket files. Keep the source and durable docs read-only and never dispatch execution.

- **Remote links / external issues (hard-stop gate in both default and auto modes):** explain the pure-local boundary, decline, and instruct the user to download or export the material to a local Markdown file first.

In both modes, classify open questions before treating a plan as unsettled:

- **Facts** — check permitted local evidence in Step 1. A stale path is a lead to relocate.
- **Ordinary engineering choices** — decide within settled scope using repository conventions. Missing implementation detail alone does not block planning.
- **Delegated design** — honor existing major architecture and long-lived external contracts. Settle open parts only with explicit delegation covering those decisions and sufficient goals and constraints. Distinguish your choices from approved requirements, examples and provisional names.
- **Blockers** — apply the Step 1 stop rule whenever required product meaning, authority or a consistent contract remains unavailable. If delivery requires an already finalized interface, design discretion cannot substitute for it. Never interview for requirements, draft a spec or take over another Ticket.

## Process

### 1. Verify progress and select near-term scope

**Check the starting point on every pass.** Use relevant local code, tests, docs, glossary and ADRs within the input boundary. Trace the behavior that matters, reusable mechanisms and earlier assumptions. Ticket numbers, files and checkmarks are leads only. Follow moved paths by symbol or behavior. Where a wrong inference could invalidate later work or spread a defect, run a focused safe check when possible. Report what you checked, what it showed and what remains uncertain. Skip unrelated history.

**Choose what to plan before slicing.**

- Honor the upstream first usable outcome (**Tracer Bullet**), strategic order and experience prerequisites. For a requested phase, verify its prerequisites and stay within it. Otherwise resume ordered work at the earliest ready unmet outcome. Include multiple independent authorized near-term goals when each can be planned reliably.
- Reuse satisfied behavior. Plan repairs to promised behavior that affect this work, such as a shared cancel defect that would propagate on rollout. Defer unrelated findings. Preserve existing commitments and constraints already in force. Adjacent capabilities need their own scope basis. Keep future direction and triggers for replanning in the breakdown or reply without drafting speculative tickets or blocking on distant unknowns.
- Propose a **Phase** only for a shared verifiable outcome likely to yield information that changes the subsequent plan. Ticket count, modules and ordinary sequencing alone never justify one. Within the same goal and authority, change engineering routes or merge, split or retire obsolete engineering phases. A phase neither requires approval by itself nor authorizes advancement.
- Continue within scope when objective criteria and engineering evidence suffice. Only people decide experience, direction and new permissions. Passing tests cannot establish satisfaction. Plan any ready trial or corrective work while rollout awaits explicit feedback. If QA materially changes the goal, reassess whether a new spec is needed before continuing. No phase reports, progress files or per-phase specs are required.

**Resolve shared design before slicing.** Keep planning in memory. Trace a representative input through the actual entry points. Decide once which mechanism owns the effective scope, how each producer supplies it and how consumers reuse it without broadening it. Set concrete defaults, conflict and partial-failure behavior, compatibility, migration and verification order, and test entry points where relevant. Follow equivalent mechanisms when suggestions go stale. For shared artifacts, including migration evidence, identify the authoritative version, who captures or implements it and who only reuses it. Either deliver the common mechanism first or settle a concrete contract and divide the work so independent contributors need no coordination. Leave local names, function organization, debugging and test helpers to implementers.

Designing an authorization mechanism grants no permission to act. For ambiguous targets require explicit selection or reject the action. Carry the chosen identity through execution. If it becomes invalid, never substitute another target. Check conflicts before any effect and distinguish them from runtime failures under the agreed partial-failure policy. Silence and auto mode grant nothing. Weigh likelihood, impact, recovery difficulty, prevention cost and feedback speed without requiring scores. Protect common paths and guard against wrong-project writes, unauthorized file inclusion and rare severe losses before effects occur. Git rollback cannot reliably recover untracked data or undo external effects. Allow small reversible experiments with quick feedback.

**Stop rule (both modes).** Resolve recoverable discrepancies locally first. If scope remains unclear, a required prerequisite is missing, or proceeding would require dropping a commitment or exceeding authority, stop affected work. Explain the gap, why it blocks delivery, evidence checked, impact and what would unblock it. Never silently change scope or write a failing set. Proceed separately only if real dependencies allow a complete independent operation without splitting an atomic set or dropping a commitment. Step 3 still applies in default mode. In auto mode recheck the remaining scope against the original commitments before proceeding.

### 2. Draft slices and the dependency graph

**Vertical Slices by default.** Follow one observable result through the artifacts it actually touches, from CLI argument to output or from documentation or skill instructions to a reader or session walkthrough. For each slice, identify what an ordinary agent would have to explore and debug independently in one run. Weigh that burden against the handoffs a split would add. Prefer separating difficult mechanisms with their own observable, testable outcomes even at some handoff cost. Keep work together when splitting would repeatedly rebuild or revise the same core behavior. Apparent size alone proves little. Executor constraints can inform the split but never replace shared decisions. Separate behavior-preserving **Prefactoring** only to remove a real obstacle, substantially reduce current complexity or prevent a clear error. Place it before affected work.

**Test each draft as a fresh handoff.** Assume access only to this Ticket and the repository with its prerequisites landed.

- State the outcome, hard constraints and exclusions. Include relevant defaults, transitions, permissions, compatibility, failure protections and decisive examples or counterexamples. Repeat necessary shared decisions in every affected Ticket (e.g. writer and reader both specify location, format and invalid data handling). References support targeted checks. Never require reconstructing decisions from the spec, sibling Tickets or session memory.
- Preserve verified entry points, reusable mechanisms, test precedents and necessary order. Distinguish binding contracts from replaceable suggestions. Leave local naming, function layout and test helpers to the implementer. A trimmed, attributed prototype fragment may clarify a precise decision.
- Give reproducible starting conditions, actions and observable results. Enforce permissions and safeguards where behavior first takes effect. For a shared scenario, name the available input or substitute and the local result it proves. Assign the remaining real combination to the Ticket with all prerequisites and keep it out of earlier pass criteria. Scenario IDs alone are insufficient.
- Include relevant recovery instructions. Follow stale paths by symbol or behavior. If a prerequisite is absent, contracts conflict or more authority is needed, stop affected work and report investigation, gap, impact and resumption conditions. Never take over another Ticket or claim success.

**Wide Refactor exception (Expand–Contract).** For mechanical codebase-wide changes (e.g. renaming a shared symbol or public schema/column) where no single **Vertical Slice** can land green, sequence as **Expand–Contract**:

1. `expand` — add the new form beside the old, keeping everything green;
2. migration batches — migrate callers per package or directory, each batch its own **Ticket** blocked by `expand`, staying green batch by batch;
3. `contract` — delete the old form once no caller remains, blocked by every migration batch.

If complete verification requires joint integration, keep the sequence, specify feasible local checks and integration conditions in each affected batch, and add one final integration-verification **Ticket** blocked by all batches (still do not encode a branching model or `branch` field).

**Blocking Edges and Frontier.** Declare a **Blocking Edge** only where one **Ticket** must land before another can start. Runtime interaction alone creates no edge. Put joint prerequisites on the integration check, never a reverse edge from an earlier producer to its future consumer. Sharing a file or using an existing mechanism does not by itself require an edge. The initial **Frontier** contains Tickets with no blockers. Readiness says nothing about safe concurrent writes in one workspace. Separate workspaces cannot resolve divergent decisions.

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

1. an output path explicitly given in this invocation, even a bare directory name like `tickets`. Resolve it from the invocation working directory unless another base is specified. Do not reinterpret it relative to the spec;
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

Wait for an explicit directory choice when Step 5 applies. Recheck relocated destinations. Before any deletion or write, verify the destination and existing contents still match the choice. Repeat Step 5 on changes. Never replace the source, even through an alias or an overwrite selection.

Check the entire proposed result in memory (include unchanged existing Tickets on append). Trace the selected scope in three directions without creating a separate plan or a Ticket for each prohibition:

1. **Source → Tickets**: locate an owner and observable check for each current behavior, exception, default, failure protection and integration obligation.
2. **Ticket → source and prerequisites**: justify each commitment and permission against the source or delegated decisions. Hide sibling Tickets and replay with only landed prerequisites and this change. Reject unsupported authority and checks needing future work. For every edge name the result without which work cannot start. Try starting each Ticket with all work outside its prerequisite chain absent.
3. **Across Tickets**: try to construct two implementations that obey their respective Tickets and pass locally yet cannot combine or both take ownership of the same mechanism. Start with independent Tickets. Vary choices left open by *both*, even if their text agrees. Trace actual artifacts, error paths and permissions from each producer through each consumer. Repeating a contract is fine. Verify who implements it once and who reuses it. Check runtime interactions separately from the prerequisites for joint verification.

**Try to pass with the wrong behavior.** For each plausible consequential mistake, replay local and combined acceptance separately. Could the wrong input, version or output look identical to the right one? Make alternatives observably different in the setup, action or observation of the very check claiming to distinguish them. For partial failure, test both what must be absent and what must survive. When independent and conditional contributions share an output, specify and check the exact surviving content and what downstream steps may publish or commit. Try dropping the whole output or publishing the stale planned version.

When a scenario recurs, carry the distinguishing conditions into every check claiming that behavior, including manual walkthroughs. In each relevant Ticket separate automated evidence, real operations and their required permissions, and experience judgments reserved for the user. Never allow one to stand in for another.

Treat a surviving counterexample as a failed check under the mode rules below. Report the affected Tickets, conflicting choices, evidence, impact and what would unblock them. When resolving it, clarify the contract or owner, revise the slices or strengthen acceptance within authority. Replay the same counterexample against the entire revised set and check the gap has not moved to another Ticket. Never drop a commitment or expand authority to make it pass.

Also check structure:

- `id`s are unique and ordered topologically (blockers first);
- every `depends_on` target exists (within the new set on overwrite, or existing ∪ new on append);
- the dependency graph is a DAG (no cycles);
- match each filename and H1 against its metadata and check every file against the **Ticket file contract** below. On append verify numbering starts immediately after the highest retained ID.

- *Default mode*: if any check fails, do not write any file — report the issue and resolve it with the user first. Once all checks pass, write the files and report each written path on its own line.
- *Auto mode*: if any check fails, fix only within settled scope and authority in memory (never edit retained Tickets) and re-run the full self-check before writing; only if an unresolvable conflict remains, stop immediately and report it — never write failing **Tickets** to disk. Once all checks pass, write the files directly and report the full set in topological order in your final reply: each **Ticket**'s `id`, `title`, `depends_on`, end-to-end behavior summary, and written file path.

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
- `depends_on`: single source of truth for **Blocking Edges**; quote each dependency as a two-digit string like `id`. Root **Tickets** must write `depends_on: []` explicitly (never omit).
- Never add `status` or `branch` by default.
- **Entry File extensions:** if the **Entry File** explicitly declares extra ticket frontmatter fields (e.g. `status`, `branch`, `owner`, `area`), merge them as declared; otherwise output only the three fields above — never guess or invent fields.

### Body example

Fit detail to the decision. A few sentences can cover a simple parameter. Use counterexamples or a state table for complex authorization. No fixed length, token, implementation file or criterion counts. Omit empty sections.

```markdown
# <NN>: <Title>

## What to build

End-to-end behavior from the user's or caller's perspective. Include the concrete shared decisions and permission limits used by this Ticket directly here, even when repeated elsewhere. Never leave agreement to implementers or create a separate design file.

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
