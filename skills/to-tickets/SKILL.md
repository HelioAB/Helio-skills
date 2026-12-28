---
name: to-tickets
description: Turn a local plan, Spec or conversation into standalone Markdown Tickets and one INDEX.md for the next human trial. Preserve later commitments. Use ONLY when the user explicitly invokes to-tickets by name (e.g. /to-tickets, $to-tickets, /to-tickets auto, or $to-tickets --auto).
disable-model-invocation: true
---

# To Tickets

Deliver only this Round’s local Ticket files and their INDEX.md. Never fetch remote URLs, publish to external trackers, dispatch work or depend on other skills.

## Invocation

Default and standalone `auto` or `--auto` (case-insensitive) behave identically. Parse output operands first. Preserve paths including `auto/plan.md` and output directory `auto`. No routine quiz.

## Inputs

Accept either source:

1. the settled plan in the current conversation, or
2. a local file path (plan or spec) — read its full contents yourself.

For an independent spec handoff, use only the spec and repository materials it declares accessible. Never rely on remembered discussion. On replanning, combine the original scope with verified results and any explicitly supplied new decisions. Keep sources, QA and durable docs read-only.

- **Remote links / external issues (hard-stop gate in both default and auto modes):** explain the pure-local boundary, decline, and instruct the user to download or export the material to a local Markdown file first.

Reject unreadable sources. Snapshot each input including designated QA (real path, device, inode and bytes). Classify open questions before treating a plan as unsettled:

- **Facts** — check permitted local evidence in Step 1. A stale path is a lead to relocate.
- **Ordinary engineering choices** — decide within settled scope using repository conventions. Missing implementation detail alone does not block planning.
- **Delegated design** — honor existing major architecture and long-lived external contracts. Settle open parts only with explicit delegation covering those decisions and sufficient goals and constraints. Distinguish your choices from approved requirements, examples and provisional names.
- **Blockers** — apply the Step 1 stop rule whenever required product meaning, authority or a consistent contract remains unavailable. If delivery requires an already finalized interface, design discretion cannot substitute for it. Never interview for requirements, draft a spec or take over another Ticket.

## Process

### 1. Verify progress and select near-term scope

**Check the starting point on every pass.** Reconcile each original Spec acceptance checkbox (or equivalent plan commitment) with actual deliverables, verification records and decisions the user supplies directly or in explicitly designated local QA. Never infer a decision from prior sessions or automatically discovered progress. Use relevant local code, tests, docs, glossary and ADRs within the input boundary. Trace the behavior that matters, reusable mechanisms and earlier assumptions. Ticket numbers, files and checkmarks are leads only. Follow moved paths by symbol or behavior. Reuse valid evidence across Rounds and Phases. If a material planning decision still depends on an uncertain fact, use the smallest decisive check permitted by the project and the grants below. Report what you checked, what it showed and what remains uncertain. Skip unrelated history.

**Choose how far to investigate.** Weigh the cost and risk of investigating now against likely costs and risks across execution, Review, rework and human intervention. If several Workers would likely retrace the same mechanism, investigate it once when worthwhile and pass the reusable findings to each affected Ticket. Explain consequential trade-offs. Stop when further exploration is unlikely to change the plan or help Workers act safely. Never survey the repository to fill sections.

**Work back from the next human judgment.** Preserve what each commitment requires and when it falls due. Examples explain behavior unless the source requires those cases themselves. Keep derived verification suggestions optional, explicitly required procedures binding and human observations for the user. A checkbox changes none of these distinctions.

A Phase delivers an independently useful result with completion criteria. It can span multiple Rounds and adds neither an approval nor permission to advance. A Round centers on one question for human trial and may involve multiple implementation, repair and independent review passes. Honor fixed milestones. Infer from settled behavior even without these labels. Keep simple changes simple (for a proven rename check old absent and new present).

- For each feature, test, fixture, environment and supporting change, ask whether deferral until feedback still permits a complete safe trial. Keep current promises, active constraints, protection against loss or duplication, recovery and relevant repairs. Compare later migration, irreversible loss and rebuilding with early investment. Explain necessary early work. Parallelism, low cost, authority or planning readiness alone never qualify. Report deferred outcomes and resumption conditions. Never draft future Tickets, even on explicit request. For example, if later sync must reuse an offline note’s identity, verify the original ID and body after quitting and reopening now. Defer sync itself.
- Dependencies order construction only. They define neither Phases nor Rounds. For progressive delivery, identify any unproven end-to-end path on which substantial work depends. Prioritize the smallest representative real path that tests the key assumption and can grow into the result (Tracer Bullet). It need not be first or a separate Ticket.
- Before committing substantial effort on uncertain feasibility, effectiveness or cost, reuse reliable evidence that resolves the uncertainty or obtain it within authority on the smallest representative real path that can answer the question. If scaling a proven path introduces a new critical unknown, use the smallest representative scale that resolves it first. Decide whether to expand from observed results, actual cost, residual risk and authority. The harder recovery would be, the more carefully verify both evidence and authority beforehand.
- Proceed directly where evidence and authority suffice. Independent work can run in parallel. Use engineering feedback to adjust investment within this Round. If the trial still needs another path, continue autonomously. Deliver for human judgment as soon as the trial is safe and complete.
- If a path fails or evidence invalidates a Spec premise, pause only affected work and promptly report reproducible evidence, impact, recommendation and resumption conditions. Preserve commitments. Pass unsaved findings to the caller for explicit forwarding. End execution before replanning if needed.
- Automated success, Phase completion or human acceptance alone never unlock later scope. Limit further work to trial preparation and necessary repairs. Repair or reorder failed QA against the original promise. For change or cancellation return affected scope for specification synthesis and wait for an updated effective Spec. Describe a requested change as pending until incorporated. Clarify only new trade-offs. Never change commitments by checking boxes, deleting or reordering Tickets.
- Advance only after verifying the delivered result AND confirming both explicit acceptance after the user personally tries the result and a separate decision to proceed as planned. Plan only remaining work. When a reserved product choice falls due, explicitly ask for that decision with evidence, impact and resumption conditions in the reply, even if a safe independent subset can proceed. Never treat that subset as the whole Round. If nothing remains now, report the gate without manufacturing Tickets.

**Check authority through the trial.** Under the target project's rules, reuse grants for a complete action the user can understand by its purpose, target, scope and consequences. Reasonably expected steps such as applicable local tests, normal TDD cycles and necessary local recovery can proceed autonomously. Experiments, verification and authorization design confer no extra rights. Recheck grants before materially expanding purpose, scale or impact. Obtain advance permission for resource use or external effects beyond existing grants.

Anticipate needs through implementation, independent Review, verification, repairs and replanning. Group foreseeable gaps in one request. Briefly explain why work must pause, **what the user needs to decide** and the impact. Bold only the decision and consequences that could materially change it. Return user-reserved actions directly without asking to take them over. Apply the stop rule to gaps essential to planning. For execution-only gaps, carry restricted actions and missing grants into the handoff and preserve safe independent work.

**Resolve shared design within delegation before slicing.** Keep planning in memory. Trace a representative input through the actual entry points. Decide once which mechanism owns the effective scope, how each producer supplies it and how consumers reuse it without broadening it. Set concrete defaults, conflict and partial-failure behavior, compatibility, migration and verification order, and test entry points where relevant. Follow equivalent mechanisms when suggestions go stale. For shared artifacts, including migration evidence, identify the authoritative version, who captures or implements it and who only reuses it. Either deliver the common mechanism first or settle a concrete contract and divide the work so independent contributors need no coordination. Leave local names, function organization, debugging and test helpers to implementers.

For ambiguous targets require explicit selection or reject the action. Carry the chosen identity through execution. If it becomes invalid, never substitute another target. Check conflicts before any effect and distinguish them from runtime failures under the agreed partial-failure policy. Silence and auto mode grant nothing. Weigh likelihood, impact, recovery difficulty, prevention cost and feedback speed without requiring scores. Protect common paths and guard against wrong-project writes, unauthorized file inclusion and rare severe losses before effects occur. Git rollback cannot reliably recover untracked data or undo external effects. Allow small reversible experiments with quick feedback.

**Stop rule (both modes).** Resolve recoverable discrepancies locally first. If scope remains unclear, a required prerequisite is missing, or proceeding would require dropping a commitment or exceeding authority, stop affected work. Explain the gap, why it blocks delivery, evidence checked, impact and what would unblock it. Never silently change scope or write a failing set. Proceed separately only if real dependencies allow a complete independent operation without splitting an atomic set or dropping a commitment. Collect all current blockers together and wait. Recheck independent work against the original commitments.

### 2. Draft slices and the dependency graph

**Vertical Slices by default.** Follow one usable, observable result end to end through the artifacts it actually touches, from CLI argument to output or from documentation or skill instructions to a reader or session walkthrough. For each slice, identify what an ordinary agent would have to explore, debug and verify independently in one run. Weigh that burden against the handoffs a split would add. Prefer separating difficult mechanisms with their own observable, testable outcomes even at some handoff cost. Keep work together when splitting would repeatedly rebuild or revise the same core behavior. Apparent size alone proves little. Executor constraints can inform the split but never replace shared decisions. Separate behavior-preserving **Prefactoring** only to remove a real obstacle, substantially reduce current complexity or prevent a clear error. Place it before affected work.

**Test each draft as a fresh handoff.** Give a Worker only this Ticket, project rules, permitted repository materials and landed prerequisites (including earlier Round results). Hide sibling Tickets, session history and the full Spec. Require no execution skill. Keep scheduling dependencies in INDEX.md alone and never link graphs across directories.

Open `What to build` with the problem, target, required behavior and deliverables. For new Ticket bodies, combine related guidance in short prose or split longer instructions where Workers need to find a decision quickly. Suggested English H3s are `Known facts and starting points`, `Scope and permissions` and `When to stop and resume`. Omit, reorder or replace them with other useful headings. No specific subheading or inline label is required. Leave the internal structure of deliverables unrestricted.

Carry Step 1’s shared contract, sole owner, reuse obligations, critical safeguards, key reasons and identified high-value counterexamples into every affected Ticket. Preserve relevant defaults, transitions, compatibility and failure behavior. For example, if authorization requires interaction, piped “yes” cannot demonstrate an interactive choice. Rejection must leave both the original entry and registration unchanged. Leave local implementation, debugging and unspecified verification methods to Workers.

Distinguish decisions from observations that may change and suggestions Workers may replace. Explain what each verified entry point answers, including useful mechanisms and test precedents, and when to recheck or widen the search. Follow stale leads by symbol or behavior and verify equivalence. A trimmed, attributed prototype fragment may clarify a precise decision.

Make the edit boundary explicit in every Ticket. Distinguish what Workers may consult, must understand and may change. Bound ownership by feature, module or directory. Name files, shared contracts and protected assets where needed. Explicitly forbid edits for read-only work. Permission to write a report leaves its review targets protected.

Separately specify applicable operational limits, sensitive resources, external effects and authorized alternatives. Be concrete about high-risk actions. For example, permission to edit a client may allow testing against a local stub while forbidding credential reads and live requests. References grant no write, execution or sensitive access rights. Lasting restrictions and enforcement belong to the project and environment.

Where a critical branch or material risk changes what to do, state the decisive observation, allowed action, affected work and resumption condition beside the behavior. Put ordinary success in acceptance. Skip exhaustive failure lists. Repeat the general pause rule in a Ticket only where omitting it poses material risk.

The general rule for missing prerequisites, conflicting contracts or insufficient authority is to pause affected work, finish safe independent checks and report evidence, impact and resumption conditions. Resume only after resolution. Never take over another Ticket or claim blocked work succeeded. If a critical unknown could overturn shared design, pause affected execution, obtain decisive evidence within authority and require replanning before resuming. Return new grants and commitment changes to the user for decision.

In `Acceptance criteria`, pair each result with sufficient evidence and its limits right there. Preserve necessary starting conditions, actions, observable outcomes, prescribed checks, order and special reporting requirements. Only cases explicitly required by the source are independently mandatory. Check permissions and safeguards where behavior first takes effect. For shared scenarios, name the available input or substitute and the local result it proves. Assign required real integration checks to the Ticket with all prerequisites and exclude them from earlier pass criteria. Scenario IDs alone are insufficient.

**Wide Refactor exception (Expand–Contract).** For mechanical codebase-wide changes (e.g. renaming a shared symbol or public schema/column) where no single **Vertical Slice** can land green, sequence as **Expand–Contract**:

1. `expand` — add the new form beside the old, keeping everything green;
2. migration batches — migrate callers per package or directory, each batch its own **Ticket** blocked by `expand`, staying green batch by batch;
3. `contract` — delete the old form once no caller remains, blocked by every migration batch.

If complete verification requires joint integration, keep the sequence, specify feasible local checks and integration conditions in each affected batch, and add one final integration-verification **Ticket** blocked by all batches (still do not encode a branching model or `branch` field).

**Blocking Edges and Frontier.** Declare a **Blocking Edge** only where one **Ticket** must land before another can start. Runtime interaction alone creates no edge. Put joint prerequisites on the integration check, never a reverse edge from an earlier producer to its future consumer. Sharing a file or using an existing mechanism does not by itself require an edge. The initial **Frontier** contains Tickets with no blockers. Readiness says nothing about safe concurrent writes in one workspace. Separate workspaces cannot resolve divergent decisions.

### 3. Locate one Round and establish write authority

1. Honor an explicit output directory exactly, even a bare name. Resolve it from the invocation working directory unless given another base.
2. Otherwise use the source Spec’s topic directory, then the project entry convention (AGENTS.md or CLAUDE.md), then `.changes/<topic>/`. Helio-skills uses `.specs/<topic>/`. Under the topic use `r-01/tickets/` even for a single Round, then `r-02/tickets/`, etc.
3. Confirm Round isolation even for explicit paths. Stop on ambiguity or collision with another Round. Never silently relocate. Leave topic consensus.md and optional Round research/, prototype/, session-log/, qa.md and qa/ to their owners. Create only required output parents and the two kinds of files above.

Inspect the complete target, including the index, before assigning IDs. Snapshot real paths, device and inode, directory listing, link targets and file bytes. For missing paths record absence and the nearest existing parent’s identity. Flag progress such as checked criteria or work underway. Distinguish grants below, reuse applicable authority and ask only for missing permissions.

- **Append** after implementation for repairs. Preserve the original basis byte for byte. Append authority includes registering new rows in INDEX.md while preserving existing rows and edges. After accepted human feedback and direction to continue, put follow-up repairs in a new Round.
- **Local revision** only when following an invalidated plan would cause error. Update only authorized affected unstarted Tickets and their edges together, keeping IDs stable. If an append requires this too, obtain both grants before writing anything.
- **Whole-set replacement** requires explicit permission for that set. Limit removals to superseded Ticket files. Proposal approval never grants overwrite authority. Leave historical formats alone.

### 4. Review the complete proposal in memory

Check the entire proposed result in memory (include unchanged existing Tickets on append). Trace the selected scope in three directions without creating a separate plan or a Ticket for each prohibition:

1. **Source and What to build → acceptance**: locate an owner and observable check for each current behavior, exception, default, failure protection and integration obligation.
2. **Acceptance criteria → goal, source and prerequisites**: justify each commitment and permission against the source or delegated decisions. Hide sibling Tickets and replay with only landed prerequisites and this change. Reject unsupported authority and checks needing future work. For every edge name the result without which work cannot start. Try starting each Ticket with all work outside its prerequisite chain absent.
3. **Across Tickets**: try to construct two implementations that obey their respective Tickets and pass locally yet cannot combine or both take ownership of the same mechanism. Start with independent Tickets. Vary choices left open by *both*, even if their text agrees. Trace actual artifacts, error paths and permissions from each producer through each consumer. Repeating a contract is fine. Verify who implements it once and who reuses it. Check runtime interactions separately from the prerequisites for joint verification.

**Replay each Ticket alone.** Use only Step 2’s fresh handoff. Follow the instructions literally and look for plausible ways a Worker could:

- edit a protected artifact because ownership is unclear,
- stay within the edit boundary yet read credentials or trigger an unauthorized external effect,
- repeat important investigation because a shared decision, reason or verified starting point is missing,
- keep investing after a premise fails because the signal to pause or the condition to resume is unclear, or
- pass every listed check while violating a commitment. Compare each completion claim with what its evidence actually proves.

Use these questions to find consequential gaps. Never turn them into required Ticket sections. Repair the affected handoffs and repeat the whole-set review of contracts, dependencies, ownership, combined behavior and acceptance.

**Try to pass with the wrong behavior in memory.** Replay plausible consequential mistakes against local and combined acceptance. Could the wrong input, version or output pass? Trace partial failures through publication or commit. If independent content B should survive failed contribution S, could either total loss or stale B+S pass instead?

Diagnose each surviving counterexample first. Is the contract ambiguous, ownership duplicated, a prerequisite misplaced or evidence insufficient? Correct the cause within authority. Follow changed goals and criteria in both directions through producers, consumers and integration. Resolve conflicting writer and reader paths to one artifact and one producer. Replay the counterexample across the revised set to catch displaced gaps.

**Choose evidence for the commitment, trial question and critical risk.** Strengthen actual acceptance only for a material evidence gap affecting this judgment. Reuse evidence across commitments or adjust an existing check first. For example, if a restart check misses provider swaps, use distinct values and compare each reopened provider with its own value. Once the check distinguishes correct from incorrect behavior, more variants alone warrant no additional tests.

In each relevant Ticket, distinguish automated checks, real operations and their required permissions, and judgments reserved for the user. State what each check can establish. Static review supports textual conclusions only, simulations cover only simulated conditions and representative runs cover only exercised paths. Where a core unknown requires real behavior, specify an authorized real check or explicitly hand it back to the user as unverified. Preserve required procedures even when expensive. Surface their costs or missing permissions. Never substitute simulation for required real evidence or automated results for human judgment.

**Recheck the whole Round.** Could a wrong delivery still pass? Remove added work unnecessary for this judgment while retaining due obligations and necessary protections. Recheck coverage after pruning. Never expand authority to make the set pass.

Check the entire graph and file contract below, including retained rows, numbering, links and one-to-one correspondence. Fix within authority and replay the full review after corrections. On unresolved conflict or missing authority essential to planning or writing, identify affected Tickets, evidence, impact and conditions to resume. Withhold the entire set.

If pre-review was requested, present the checked scope, deferrals, assumptions, exact paths, proposed changes and dependencies and wait for approval before any filesystem effect.

### 5. Recheck, write and validate

Immediately before writing or deleting, reread every source and designated QA and compare all input and target snapshots, including identities, listing and bytes. Stop on unreadable evidence. On change, redo affected planning, whole-set review and any requested pre-review. Reassess authority for changed destinations or contents. Never use stale approval. Even on replacement, reject writes or deletions overlapping sources, retained files, durable documents or unrelated files by path, symlink or device/inode. Check parents and hard links before effects.

Write new or revised Tickets first, perform only authorized removals, then write INDEX.md last. Compare the actual directory, saved bytes and preserved files with the reviewed result. Run the bundled validator with Node.js 18+ using the actual Tickets directory as its sole argument (resolve the script from this SKILL.md):

```sh
node "<skill-directory>/scripts/validate-index.mjs" "<actual-tickets-directory>"
```

This sequence is not atomic. Interruption, disk mismatch, missing script or nonzero exit means **undelivered**. Never schedule from index presence. Report the failure, inspect the actual state again, repair within authority and repeat full review, disk comparison and validation. Exit 0 checks structure only. On success report scope, deferrals, assumptions, index path, each Ticket’s path, ID, title, behavior and direct prerequisites, and identify retained files.

### Execution handoff (instructions only)

Include the trial question, authority limits, open requests and deferred commitments in the handoff. Never dispatch. For one Change, finish planning before handing execution, coordination and verification to the Orchestrator. End the execution phase before replanning.

- The Orchestrator reads INDEX.md and runtime state, opening Tickets as needed. A prerequisite counts only once verified and available in the downstream environment. Assignment, retries, results and state belong to execution.
- Workers read the original assigned Ticket directly, choose their strategy, fill in routine steps without separate approval or reporting, verify in the prescribed order and report results. If an action affects another Ticket’s prerequisites, changes a shared contract or exceeds authority, pause that action and report reproducible evidence, impact and conditions to resume.
- Within authority, proceed unattended through implementation, independent Review, necessary repairs and any subsequent replanning. Apply Step 1’s investment and grant checks as actual costs and risks emerge. A finding grants no write or call permission. Repair only issues blocking current commitments or a safe, meaningful trial. Bring other findings to the user at feedback without prolonging Review.
- For new gaps, pause only affected actions. Finish safe independent work and group outstanding requests near feedback using Step 1’s format. Return reserved actions directly. No dedicated permission Ticket, final QA Ticket or fixed last Ticket is required. If blocked with no meaningful safe work left before feedback, return early with the blocker, evidence, impact and conditions to resume.
- With write authority, the Orchestrator updates engineering checkboxes from verified results and human acceptance checkboxes only from actual user feedback. Report proposed updates if unauthorized. Proactively report Round results, outstanding issues, unverified items, remaining commitments, recommended next steps and decisions needed. Even if A passes, surface pending B without waiting for another planning call. Claim overall completion only with evidence for every commitment.
- The user personally evaluates the trial and may reopen discussion, research, try a prototype, change direction or stop. Apply Step 1’s advancement gate. Checkbox edits never change commitments. Return changes or cancellations for specification synthesis.

## Round file contract

Keep INDEX.md with the Tickets. It alone declares static dependencies. Store no runtime state, fixed batches or duplicate graph. Include the Spec line only for a source Spec, using its actual filename and a relative path calculated from INDEX.md.

```markdown
# Tickets Index

Spec: [spec.md](../../spec.md)

| id | path | depends_on |
|---|---|---|
| T-01 | [T-01-create-note.md](./T-01-create-note.md) | - |
| T-02 | [T-02-edit-note.md](./T-02-edit-note.md) | T-01 |
| T-03 | [T-03-export-note.md](./T-03-export-note.md) | T-01 |
| T-04 | [T-04-export-edited-note.md](./T-04-export-edited-note.md) | T-02, T-03 |
```

- One row per Ticket in ascending stable directory-local ID order. Use T-01 through T-99. Append from the highest retained number plus one. Stop and report exhaustion. Never renumber for dependencies. T-02 may depend on T-05.
- List direct prerequisites only, comma-separated and all required, or `-` for none. Reject duplicate edges, missing targets, self-dependencies and cycles.
- One distinct file per ID, `T-NN-<slug>.md` with lowercase English words separated by hyphens. Use the exact filename as link text and `./filename` as target in this directory. Reject aliases.
- Start each Ticket with only the matching id in frontmatter regardless of project field requests. Match the H1 ID and supply a nonempty title. Write title and prose in the input language. Keep fixed headings in English. Use the H2s below in order and checkable acceptance criteria. Under `What to build`, follow Step 2’s flexible organization and always state the edit boundary, with or without a label. Omit References unless useful and keep it to brief relative links to existing materials. Scale detail to the decision.

```markdown
---
id: T-02
---

# T-02: Edit a saved note

## What to build

Users cannot correct a saved note. Add body editing and saving to the note editor and cover the change with tests. Preserve the original ID so existing links still open the edited note. Creating a copy with the new text would leave those links pointing to stale content.

Modify only the note editor module and its tests. You may inspect storage and must understand and reuse its read and update operations by ID. Leave storage code, interfaces and data format unchanged.

Use disposable local test notes only. Do not read production credentials or contact live services. Leave user data untouched. First read a saved test note by ID to confirm storage can retrieve the target. If that fails, pause editing work, report the reproduction steps and impact, and retry the read once the prerequisite is restored. Resume when the original ID resolves correctly.

## References

- [Spec](../../spec.md)

## Acceptance criteria

- [ ] For verification, run the editor tests first. With one saved test note, edit and save its body. Assert that the only stored note retains its ID and has the new body. Report the result. This checks in-session updates and duplicate prevention only. It cannot establish persistence after restart.
- [ ] Record the ID of a disposable test note whose body is “The spring breeze turns the southern bank of the Yangtze green again”. Replace the body with “Autumn rain”, save and quit. Reopen the note by its original ID and verify that the body reads exactly “Autumn rain”. At delivery, report the original ID and the reopened value. This checks persistence by ID for the exercised edit only.
```
