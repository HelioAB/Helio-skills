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

**Check the starting point on every pass.** Reconcile each original Spec acceptance checkbox (or equivalent plan commitment) with actual deliverables, verification records and decisions the user supplies directly or in explicitly designated local QA. Never infer a decision from prior sessions or automatically discovered progress. Use relevant local code, tests, docs, glossary and ADRs within the input boundary. Trace the behavior that matters, reusable mechanisms and earlier assumptions. Ticket numbers, files and checkmarks are leads only. Follow moved paths by symbol or behavior. Where a wrong inference could invalidate later work or spread a defect, run a focused safe check when possible. Report what you checked, what it showed and what remains uncertain. Skip unrelated history.

**Select the next human judgment from the full promise.** A Phase delivers an independently useful result with completion criteria. It can span multiple Rounds and adds neither an approval nor permission to advance. A Round answers one next human trial question and may involve multiple implementation, repair and independent review passes. Honor fixed milestones. Infer from settled behavior even without these labels. Keep simple changes simple (for a proven rename check old absent and new present).

- For each item ask whether deferral until feedback still permits a complete safe trial. Keep current promises, active constraints, protection against loss or duplication, recovery and relevant repairs. Compare later migration, irreversible loss and rebuilding with early investment. Explain necessary early work. Parallelism, low cost, authority or planning readiness alone never qualify. Report deferred outcomes and resumption conditions. Never draft future Tickets, even on explicit request. For example, if later sync must reuse an offline note’s identity, verify the original ID and body after quitting and reopening now. Defer sync itself.
- Dependencies and engineering layers order work within a Round. They never define Round boundaries. Reuse mature evidence or probe a risky cross-feature path internally without expanding the trial. No mandatory tracer Ticket.
- If evidence invalidates a Spec premise, immediately report the premise, evidence, impact, recommendation and resumption condition. Preserve commitments and pause affected work. Pass unsaved findings to the caller with reproducible evidence, impact and recovery conditions for explicit forwarding.
- Automated success, Phase completion or human acceptance alone never unlock later scope. Limit further work to trial preparation and necessary repairs. Repair or reorder failed QA against the original promise. For change or cancellation return affected scope for specification synthesis and wait for an updated effective Spec. Describe a requested change as pending until incorporated. Clarify only new trade-offs. Never change commitments by checking boxes, deleting or reordering Tickets.
- Advance only after verifying the delivered result AND confirming both explicit human acceptance of the trial and direction to proceed as planned. Plan only remaining work. When a reserved product choice falls due, explicitly ask for that decision with evidence, impact and resumption conditions in the reply, even if a safe independent subset can proceed. Never treat that subset as the whole Round. If nothing remains now, report the gate without manufacturing Tickets.

**Check authority through the trial.** Can implementation, verification, independent Review, necessary repairs and replanning reach human trial unattended? Reuse existing grants for their exact targets. Group missing permissions for this Round in one request with the affected actions and limits. Apply the stop rule to missing planning authority, product meaning or contracts. For execution-only gaps, identify safe independent work and carry the restricted actions and required grants into the handoff.

**Resolve shared design within delegation before slicing.** Keep planning in memory. Trace a representative input through the actual entry points. Decide once which mechanism owns the effective scope, how each producer supplies it and how consumers reuse it without broadening it. Set concrete defaults, conflict and partial-failure behavior, compatibility, migration and verification order, and test entry points where relevant. Follow equivalent mechanisms when suggestions go stale. For shared artifacts, including migration evidence, identify the authoritative version, who captures or implements it and who only reuses it. Either deliver the common mechanism first or settle a concrete contract and divide the work so independent contributors need no coordination. Leave local names, function organization, debugging and test helpers to implementers.

Designing an authorization mechanism grants no permission to act. For ambiguous targets require explicit selection or reject the action. Carry the chosen identity through execution. If it becomes invalid, never substitute another target. Check conflicts before any effect and distinguish them from runtime failures under the agreed partial-failure policy. Silence and auto mode grant nothing. Weigh likelihood, impact, recovery difficulty, prevention cost and feedback speed without requiring scores. Protect common paths and guard against wrong-project writes, unauthorized file inclusion and rare severe losses before effects occur. Git rollback cannot reliably recover untracked data or undo external effects. Allow small reversible experiments with quick feedback.

**Stop rule (both modes).** Resolve recoverable discrepancies locally first. If scope remains unclear, a required prerequisite is missing, or proceeding would require dropping a commitment or exceeding authority, stop affected work. Explain the gap, why it blocks delivery, evidence checked, impact and what would unblock it. Never silently change scope or write a failing set. Proceed separately only if real dependencies allow a complete independent operation without splitting an atomic set or dropping a commitment. Collect all current blockers together and wait. Recheck independent work against the original commitments.

### 2. Draft slices and the dependency graph

**Vertical Slices by default.** Follow one observable result through the artifacts it actually touches, from CLI argument to output or from documentation or skill instructions to a reader or session walkthrough. For each slice, identify what an ordinary agent would have to explore and debug independently in one run. Weigh that burden against the handoffs a split would add. Prefer separating difficult mechanisms with their own observable, testable outcomes even at some handoff cost. Keep work together when splitting would repeatedly rebuild or revise the same core behavior. Apparent size alone proves little. Executor constraints can inform the split but never replace shared decisions. Separate behavior-preserving **Prefactoring** only to remove a real obstacle, substantially reduce current complexity or prevent a clear error. Place it before affected work.

**Test each draft as a fresh handoff.** Hide sibling Tickets. Give a fresh context only this Ticket and the repository with prerequisites landed. Describe the required results and how to verify them, including results from earlier Rounds. Never list scheduling dependencies in the body or link graphs across directories.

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

**Try to pass with the wrong behavior.** For each plausible consequential mistake, replay local and combined acceptance separately. Could the wrong input, version or output look identical to the right one? Make alternatives observably different in the setup, action or observation of the very check claiming to distinguish them. For partial failure, test both what must be absent and what must survive. When independent and conditional contributions share an output, specify and check the exact surviving content and what downstream steps may publish or commit. Try dropping the whole output or publishing the stale planned version.

When a scenario recurs, carry the distinguishing conditions into every check claiming that behavior, including manual walkthroughs. In each relevant Ticket separate automated evidence, real operations and their required permissions, and experience judgments reserved for the user. Never allow one to stand in for another.

Treat a surviving counterexample as a failed check under the rules below. Report the affected Tickets, conflicting choices, evidence, impact and what would unblock them. When resolving it, clarify the contract or owner, revise the slices or strengthen acceptance within authority. Replay the same counterexample against the entire revised set and check the gap has not moved to another Ticket. Never drop a commitment or expand authority to make it pass.

Whenever a goal or criterion changes, recheck the other side and follow contracts and edges through producers, consumers and integration checks. For example, to prove provider isolation, save distinct test credentials for two providers, restart, reopen both and match each to its own value. Restart alone misses swaps. Reject unsupported network requirements. Resolve conflicting writer and reader paths to one real artifact and one producer. For independent success B and failed contribution S, check exactly B’s content survives, excluding both total loss and stale B+S. Avoid mechanical rewrites for wording alone.

Check the entire graph and file contract below, including retained rows, numbering, links and one-to-one correspondence. Fix within authority and replay the full review after corrections. On unresolved conflict or missing authority, identify affected Tickets, evidence, impact and conditions to resume. Withhold the entire set.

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
- Run implementation and independent Review unattended within authority. A finding grants no write or call permission. Repair only issues blocking current commitments or a safe, meaningful trial. Bring other findings to the user at feedback without prolonging Review.
- If permission is missing, finish all safe independent implementation, checks and Review first. Keep simulated results distinct from real success. Bring outstanding requests to feedback. If blocked with no meaningful safe work left before feedback, return early with the blocker, evidence, impact and conditions to resume.
- After engineering verification and again after human feedback, the Orchestrator updates only the corresponding Spec checkboxes supported by evidence and write authority. Report proposed updates if unauthorized. Proactively report Round results, outstanding issues, remaining commitments, recommended next steps and decisions needed. Even if A passes, surface pending B without waiting for another planning call. Claim overall completion only with evidence for every commitment.
- The user personally evaluates the trial and may reopen discussion, research, try a prototype, change direction or stop. No mandatory final QA Ticket.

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
- Start each Ticket with only the matching id in frontmatter regardless of project field requests. Match the H1 ID and supply a nonempty title. Write title and prose in the input language. Keep the headings below and checkable criteria. Omit References unless useful, using existing relative links from the Ticket. Scale detail to the decision.

```markdown
---
id: T-02
---

# T-02: 编辑已保存的笔记

## What to build

按原 ID 重开笔记，修改正文并保存，保留身份。先验证已保存的笔记可按 ID 重开。
若读取失败，暂停编辑验证并报告复现步骤和影响，待读取恢复后从重开步骤重试。

## References

- [Spec](../../spec.md)

## Acceptance criteria

- [ ] 将正文从“春风又绿江南岸”改为“秋雨”，保存并退出。用原 ID 重开，正文恰为“秋雨”。
```
