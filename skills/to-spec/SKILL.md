---
name: to-spec
description: Synthesize a converged discussion or self-contained source document(s) into a local independent-handoff spec.md with pre-flight checks, decision-gap validation, and traceable acceptance criteria across human trials. Use ONLY when the user explicitly invokes /to-spec or $to-spec; never auto-invoke from natural language.
disable-model-invocation: true
---

# To-Spec — Local-First Spec Synthesizer

Synthesize already-settled decisions and codebase understanding into a clean local `spec.md` that supports **Independent Handoff**: a fresh session should be able to break down tickets, implement, verify, and discuss adjacent modules using only `spec.md` and the accessible repository materials it declares, without rereading the original conversation. Self-contained and local-only: do not interview the user, do not design or invent missing contracts, do not modify persistent documentation, do not call or couple to any external tracker, and do not depend on external configuration layers.

## Invocation & Execution Modes

- **Source inputs (positional arguments)**: optional path(s) to one or more self-contained source documents. Omit to synthesize from the current conversation; when provided, read all source documents in full.
- **Destination (`--output <path>`)**: optional flag specifying the single target file to write (for example, `$to-spec auto notes.md research.md --output .specs/login/spec.md` reads both `notes.md` and `research.md` and writes only `.specs/login/spec.md`).
- Default, standalone `auto` and `--auto` (case-insensitive) are equivalent. Consume output operands first. Preserve paths such as `auto/notes.md` and `--output auto`. Read local Consensus like any other source. No routine confirmation.

## Workflow

Execute these steps in strict order without introducing multi-round interviews.

### 1. Context & Repository Discovery

- **Input modes**:
  - *In-session* (no positional arguments): use the current conversation context (for example, immediately after `grill-x` or a design discussion).
  - *Cross-session* (one or more positional arguments): read every provided self-contained source document (interview notes, research notes, design memos) in full.
- **Input gate**: accept only a converged conversation or self-contained local materials. Reject remote inputs without fetching them. Stop for unreadable inputs. For incomplete or unconverged local proposals, run both checks below and report blocking gaps in Step 3 without writing. Explicitly bounded unknowns can be part of a settled handoff. Record each input's resolved file identity and contents for the final comparison.
- **Repository discovery**:
  - Read `AGENTS.md` (if present) for repository conventions, spec destination rules, and any explicit frontmatter schema.
  - Discover and read relevant persistent docs if present: `GLOSSARY-MAP.md`, `GLOSSARY.md` (including domain glossaries such as `docs/domains/<ctx>/GLOSSARY.md` or legacy `docs/domains/<ctx>.md`), and applicable `ADR` directories (`docs/adr/`, `docs/domains/<ctx>/adr/`, `<pkg>/docs/adr/`, etc.).
  - Inspect relevant parts of the codebase: existing modules, interfaces, and test or verification precedents.
- **Graceful degradation**: if the target repository lacks `AGENTS.md`, glossaries, ADRs, or exclusion logs, proceed normally using whatever code and docs exist. Never require a repository to adopt a doc layout first.

### 2. Pre-flight Checks

Complete both checks before assessing gaps or proposing verification. Search by domain concepts and synonyms, using the glossary where available.

1. **Redundancy Check**: compare requested outcomes, triggers, exceptions and protections with actual code and tests. Identify what must change and what must survive. A matching module or partial implementation supplies the baseline. Pause for redundancy only if the whole requested delta is already satisfied.
2. **Prior-Rejection Check**: compare the proposed behavior and approach with ADRs, exclusion records, other binding constraints and known behavior. Check the original rationale, scope, exceptions and subsequent revisions. Flag applicable prior rejections and substantive conflicts. Shared vocabulary or an alternative passed over once is insufficient.

**After both checks**, if either warrants a pause, report both results with locatable evidence and reasons. Wait for the user to abort or explicitly override the findings. Write nothing meanwhile. Record the scope and basis of any override in the spec. It grants no file overwrite permission.

### 3. Decision Reconciliation & Decision Gap Check

Run after Step 2 Pre-flight Checks in both in-session and cross-session modes:

1. **Internal Decision Reconciliation** (do not output a per-question ledger):
   - Reconcile every decision affecting delivery or downstream judgment from its final effective semantics — check basis, certainty level, key rationale, applicable scope, exceptions, and whether later decisions **replace** or **qualify** earlier ones so obsolete recommendations never override explicit authorization.
   - Distinguish **user-confirmed constraints**, **existing repo conventions/ADRs**, **already-formed delegated designs**, **tentative choices/names**, **suggestions**, and **open/undecided items**. State provenance and scope only where omission could mislead — never stamp every sentence with a tag.
2. **Scope before authority**: identify what this deliverable must settle now. Never postpone a commitment to avoid a gap. Preserve formed designs at their actual maturity, including concrete delegated results without implying item-by-item approval. Keep illustrative examples distinct from decisions.
   - For implementation planning, when goals, hard constraints and design authority suffice, hand the planner (normally to-tickets before ticket breakdown) the delegated scope, binding constraints, unresolved choices and authority limits together. Never exercise that delegation here or invoke the planner.
   - Design authority over an authorization mechanism grants no operational permission. If the object of authorization is ambiguous, leave it unresolved. A planner may design explicit selection or refusal on ambiguity, never select on the operator's behalf.
   - For each independently judgeable behavior, identify what must or must never happen, under which conditions, when it is due and when its constraints first bind. Separate examples that explain the rule from cases explicitly promised in their own right.
3. **Authority through trial**: anticipate the actions needed through hands-on use under the target project's rules. Reuse authorization for a complete action whose purpose, target, scope and consequences the user can understand. Within that grant, reasonably expected applicable local tests, normal TDD cycles and necessary local recovery can proceed autonomously. This assessment guides handoff only. Keep synthesis local and write only the Spec.
   - Experiments, verification and designing permission mechanisms confer no extra authority. Recheck coverage when purpose, scale or impact materially expands. Obtain prior permission for resource use or external effects outside the grant. Hand user-reserved actions directly back to the user without asking to take over.
   - Group genuinely missing decisions at the relevant gate. Briefly explain why work stops, bold **what the user must decide** and describe the impact. Bold an impact only if it could change the choice.
4. **Decision Gap Check (hard-stop gate)**:
   - Stop for required current product semantics, permissions or contracts that existing decisions and valid delegation cannot resolve. If the requested artifact itself must contain a finalized contract, unexercised design authority cannot supply it. Identify each missing decision, what was checked, its impact and what would unblock delivery.
   - **Not Decision Gaps**:
     - Open questions when the task is scoped to **handing off open questions** (preserve them as undecided);
     - Tentative names or choices when leaving them tentative still permits unambiguous delivery (preserve their tentative tone; if delivery requires a firm value, treat as a Decision Gap);
     - Future unknowns that do not affect current commitments, ordinary implementation details, missing background rationale (never fabricate and never block solely for missing background), verification methods derivable in Step 4, or an unspecified destination path (handled in Step 4).
     - Execution-only limits. Carry them into the handoff with the affected actions, missing permissions or evidence, resumption conditions and safe independent work that can continue. Never defer a decision needed to plan now.
   - **On any Decision Gap**: stop immediately, list every gap and why it blocks the spec, and end your turn. Do not interview, offer questionnaires, or fill in answers; ask the user to resolve the gaps first (e.g. via `grill-x` or updating source documents) and re-invoke `to-spec`.

### 4. Resolve verification and destination

Define the Verification Boundary for each judgment. State what must be shown, what evidence would suffice given the behavior, trial question and key risks, and who may obtain it under Step 3.

- Preserve explicitly required procedures even when costly, indispensable reproduction steps and safety protections. Keep derived suggestions optional. Prefer the fewest suitable existing high-level entry points and reuse evidence across commitments. For non-code consider walkthroughs and static checks. For a proven label-only change, checking old absent and new present may suffice.
- Keep illustrative cases in explanatory prose. Separate engineering evidence from what the user must observe and judge firsthand. Static review supports textual conclusions, simulations cover simulated conditions and real runs cover the paths exercised. When actual behavior is decisive, require evidence from authorized real use or hand the observation back to the user.
- Where permission or evidence falls short, name the unsupported conclusion and what is missing. Leave the affected check open without weakening the requirement. Apply Step 3 if the gap blocks planning.

Use explicit output first, then the repository entry instructions (e.g. `.specs/<topic>/spec.md` in Helio-skills), otherwise `.changes/<topic>/spec.md`. Instantiate placeholders. Never fall back to .scratch. Require a local target outside persistent docs. Compare canonical paths and device/inode against every input and protected document. Refuse aliases even with permission. Inspect existing content and wait for overwrite permission specific to this path and content unless already given. Pre-flight overrides, draft review and file permissions are independent.

### 5. Draft, Review & Write Local `spec.md`

Prepare the complete draft in memory. State the full goal once. Track each independent behavioral commitment, current or later, with a Markdown checkbox beside its outcome where due. Separate engineering verification from human acceptance where both apply. Leave checks open unless supported by the corresponding evidence. Omit redundant sections, artificial levels and separate plans.

- Preserve fixed milestones and necessary order with their reasons. Only established decisions or explicit delegation may determine feedback order. Within that scope explain what to deliver first, why it is worth trying early and what the user should try and judge. Keep suggestions and preferences distinct from requirements. Never select an ungranted direction. Apply Step 3 to consequential gaps.
- For staged delivery, preserve each Phase's useful outcome and completion criteria. A Phase may span multiple Rounds, each centered on one hands-on judgment. Engineering dependencies govern construction order only. Leave engineering design, slicing and scheduling to planning.
- Check constraints when they first bind without moving later delivery forward. If later sync must reuse an offline record's identity, require identity to survive reopening in the offline Round. Keep sync itself due later. State remaining outcomes and when work can resume.
- At closeout the Orchestrator verifies actual results and, with Spec write authority, updates engineering checks from engineering evidence and human checks from actual user feedback. Without write authority it reports proposed updates. Report remaining commitments and resumption conditions either way. Synthesis does not monitor progress. Checking a box never changes the agreement. Changes or cancellations require renewed synthesis.
- Advance only after verifying the delivered outcome, obtaining explicit user acceptance after personal trial and receiving a separate decision to continue as planned. Automated success, Phase completion or acceptance alone is insufficient.

- **Language**: write `spec.md` in the language of the current conversation; if synthesizing cross-session without a clear conversation language, match the source documents or target repository's existing documentation language.
- **Grounding**: use the repository's domain glossary vocabulary consistently throughout, and respect all applicable ADRs.
- **Format**: write clean GitHub Flavored Markdown ready to publish verbatim as an issue body if desired, and never simulate labels, status tags, or multi-person comment threads in the body.
  - Default to **no YAML frontmatter**: the first line of the file is the Markdown H1 heading (`# <Title>`), followed by section headings.
  - Include YAML frontmatter **only** when the target repository's `AGENTS.md` or the current `to-spec` invocation arguments explicitly define a YAML frontmatter schema; place it before the body following that schema verbatim, and still begin the Markdown body with `# <Title>`.
- **Paths & code in `Implementation Decisions`**: omit volatile internal file paths and implementation code snippets by default, as they go stale quickly under refactoring. Exactly two exceptions are allowed:
  1. *Prototype snippets*: if a prototype produced a decision-dense snippet (state machine, reducer, schema, type shape) that encodes a decision more precisely than prose, inline only the trimmed decision-bearing parts and briefly note that it came from a prototype.
  2. *Contract Anchor Paths*: concrete file paths that are themselves part of the change contract (such as a targeted spec/policy doc, config file, or specific skill file being created or modified).
- **Information Retention Standard (single source of truth for drafting, acceptance, and pre-write review)**: judge quality by handoff outcomes (no length or citation-count targets). Decide what to retain by asking: *"If omitted, could a fresh receiver deliver the wrong behavior, relax acceptance, expand authorization, or misapply the decision to an adjacent problem?"* Keep key conclusions directly in `spec.md` (original transcripts are for traceability only); when citing accessible repo materials, note their purpose and scope. Never require companion files, per-question ledgers, per-sentence tags, fixed boilerplate, or minimum length:
  - *Cases and obligations*: retain decisive examples and counterexamples alongside the rule they clarify. Only an explicit commitment to deliver a case itself gives it a separate checkbox. Preserving a failure scenario or suggesting a check never by itself mandates a test run.
  - *Optimization*: connect baseline, trigger, observable consequence and locatable evidence to the target delta and preserved behavior. Separate verified causes from hypotheses and retain reasons for rejecting alternatives. Put volatile evidence locators in Further Notes.
  - *Exploration*: connect the original unknown and hypothesis to what research or prototypes actually demonstrated, their limits, user corrections, decisive counterexamples and the effective decision. Separate observable acceptance from subjective feedback still sought. Invent no experience questions for simple fixes.
  - *Time and scope*: retain existing stage goals, constraints, completion and reassessment conditions, including reasons and exceptions for cross-stage rules. Keep settled future goals and known limits even when engineering is open. Distinguish deferred, low-priority, undecided (with affected scope) and excluded work. Preserve agreed architecture, protocols, interactions and migration strategy. Leave roadmaps and construction steps to planning unless recording existing strategic decisions.
  - *Trade-offs, authorization, scope & exceptions*: for user-corrected, easily re-litigated, or scoped decisions, retain the **final choice**, **grounded rationale** (inline or in a brief subsection), **counterexamples/scenarios**, **authorization boundaries**, **applicable conditions**, and **exceptions**. Never attribute every argument for an adopted option to the user's own words, and never treat a rejected alternative as a permanent global ban.
  - *Migrations, audit/review findings & handoffs*: for every independent finding or failure scenario, preserve its **trigger condition**, **observable consequence**, and **locatable evidence** — never collapse distinct failure scenarios under a bare topic label.
  - *Observable behaviors & acceptance details*: preserve **success and failure paths**, **negative conditions** (what must NOT happen), **required user-facing prompts/outputs**, and **exceptions** — keeping prose, examples, and acceptance criteria aligned on every detail that affects pass vs. fail.
  - *Adjacent-module reuse*: state **principles that carry forward**, **parts still open for discussion**, and **this iteration's scope boundary** (implementation requires independent scope authorization).
  - *Spatial/operational relationships*: when prose alone is unclear, retain a trimmed **final-state prototype**, **I/O example**, or **event/state sequence**, distinguishing **mandatory behavior/intent**, **illustrative layout**, and **unsettled details** (never carry superseded early defaults into the final prototype).

Use the following template, adapting sections to the task type:

```md
# <Clear, concise task title>

## Problem Statement

The problem from the user's or operator's perspective.

## Solution

The solution from the user's or operator's perspective.

## Expected Behaviors
<!-- Use user stories if helpful. Group by Phase or Round only where applicable.
Repeat the following beside each current or later outcome, omitting unused parts.
Keep conditions, exceptions, rationale and illustrative cases with the rule.
Show fixed milestones, first binding constraints, later delivery and resumption gates.
For settled or delegated feedback order explain why this outcome is worth trying first. -->

### <Outcome and when due>
- [ ] Engineering verification — <observable required or forbidden behavior under its conditions>
- [ ] Human acceptance — <what the user must try and judge firsthand>

## Implementation Decisions

Record settled decisions and formed designs at their actual maturity. Hand off delegated design scope, constraints, unresolved choices and authority limits together.

## Testing Decisions
<!-- Use `## Testing Decisions` for executable code changes, or
`## Verification Decisions` for non-code changes (Markdown skills, docs, config). -->

- For each judgment above, identify sufficient evidence and authority to obtain it. Distinguish mandatory procedures, essential reproduction and safeguards from optional derived checks and relevant precedents. Separate firsthand observations from engineering results.
- Identify unsupported conclusions, execution limits, safe independent work and what would unblock the rest. Group missing decisions with the stop reason, **decision needed** and impact. Bold only choice-changing impacts alongside the decision. Return reserved actions to the user.

## Out of Scope

Explicitly excluded items and boundaries.

## Further Notes
<!-- Optional: omit if there are no relevant references, override notes, or caveats. -->

Supplemental context, links/references to accessible glossaries, ADRs, or
evidence docs (noting purpose and scope), pre-flight override notes (if any),
and non-blocking caveats.
```

Omit the HTML instructional comments from the generated `spec.md`.

#### Pre-Write Bidirectional Check

Before writing, perform two quick passes directly in the current session (without spawning another agent, rereading full session transcripts, or asking for another confirmation), using the **Information Retention Standard** above:

1. **Source → Spec**: locate every current and later behavioral commitment beside its check. Compare conditions, exceptions, key reasons, milestones, first binding constraints, delivery dates or stages, trial questions and resumption gates. Restore omissions and weakened requirements, including mandated verification and safeguards. Check that examples still explain the intended boundaries and that prose, checks and verification agree.
2. **Spec → Basis**: trace every promise, contract, default, constraint, evidence requirement, sequence and continuation gate to effective decisions, formed designs, applicable project rules or the precise scope of delegation. Verify each checked state against the right evidence and each action against its grant. Correct premature delivery, examples or suggestions promoted to obligations, unsupported design choices and excess permissions. Keep derived evidence suggestions visibly optional.

Leave ordinary implementation details to development, and never fabricate or block solely for missing background rationale. If this check uncovers a genuinely blocking Decision Gap, follow Step 3 and stop without creating or overwriting `spec.md`, even if overwrite was approved.

Correct omissions and overclaims yourself and repeat both passes after corrections, then show the reviewed draft, verification and destination and wait if pre-review was requested. Once clear, **re-check sources and target immediately before writing**:

- Re-resolve and reread all local inputs. If any changed, restart synthesis and review from the new basis, repeating any affected requested review. Stop if inputs are no longer valid. Re-resolve the target and repeat Source Protection even if the path text is unchanged. Compare file identity as well as canonical paths to catch hard links and redirected symlinks. Never target persistent docs.
- If the resolved destination changes, repeat both guards on the new path. Repeat affected requested review.
- If the destination was newly created during drafting, or if the previously approved file's contents changed since confirmation, leave the file untouched and pause for explicit overwrite authorization.
- If the confirmed path and approved contents are unchanged, do not re-ask for overwrite permission; if the target still does not exist, create it normally (creating parent directories if needed).
- Write only the reviewed local Spec. Do not create side files. Verify the saved contents against the draft before reporting success.
- Note: this pre-write re-check protects against stale overwrite authorization, but does not guarantee OS-level atomic writes.

### 6. Read-Only Persistent Doc Reminder

Persistent documents (`GLOSSARY.md`, `GLOSSARY-MAP.md`, and `ADR` files) are **strictly read-only** during `to-spec`. Never create or edit them.

After writing `spec.md`:
1. Report saved path and Verification Boundary.

2. Check whether the synthesized context introduced any **Durable Decisions** (architecture, boundary, or cross-task policy decisions whose lifecycle outlives this single spec) or **new domain terms** not yet recorded in the target repository's glossaries or ADRs.
3. If any exist, append a clearly labeled **Pending Persistent Doc Updates (Read-Only Reminder)** section at the end of your reply listing each unrecorded durable decision and/or new term so the user can record them separately. If none exist, briefly state that no unrecorded durable decisions or new terms were detected.
