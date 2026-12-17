---
name: to-spec
description: Synthesize a converged discussion or self-contained source document(s) into a local independent-handoff spec.md with pre-flight checks, decision-gap validation, and an optional explicit auto mode. Use ONLY when the user explicitly invokes /to-spec or $to-spec; never auto-invoke from natural language.
disable-model-invocation: true
---

# To-Spec — Local-First Spec Synthesizer

Synthesize already-settled decisions and codebase understanding into a clean local `spec.md` that supports **Independent Handoff**: a fresh session should be able to break down tickets, implement, verify, and discuss adjacent modules using only `spec.md` and the accessible repository materials it declares, without rereading the original conversation. Self-contained and local-only: do not interview the user, do not design or invent missing contracts, do not modify persistent documentation, do not call or couple to any external tracker, and do not depend on external configuration layers.

## Invocation & Execution Modes

- **Source inputs (positional arguments)**: optional path(s) to one or more self-contained source documents. Omit to synthesize from the current conversation; when provided, read all source documents in full.
- **Destination (`--output <path>`)**: optional flag specifying the single target file to write (for example, `$to-spec auto notes.md research.md --output .specs/login/spec.md` reads both `notes.md` and `research.md` and writes only `.specs/login/spec.md`).
- **Default mode**: active unless an explicit standalone `auto` or `--auto` argument is passed. Runs all six steps including the single pre-write confirmation in Step 4.
- **Auto mode**: active **only** when the invocation arguments contain the standalone token `auto` or `--auto` (case-insensitive, excluding path values such as the operand of `--output` — e.g. `/to-spec auto notes.md` or `$to-spec notes.md --AUTO`). Never match substrings inside paths or filenames (e.g. `auto/notes.md`), and never activate implicitly from conversation context.
- **Scope of difference**: Auto mode skips **only** the routine pre-write confirmation in Step 4. All hard-stop gates (Step 2 pre-flight checks, Step 3 decision-gap check, source protection, overwrite guard, and pre-write target re-check) and the Step 6 read-only persistent-doc reminder apply identically in both modes. Mode-specific behavior is detailed only in Step 4 (path resolution & confirmation) and Step 6 (post-write report).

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
3. **Decision Gap Check (hard-stop gate)**:
   - Stop for required current product semantics, permissions or contracts that existing decisions and valid delegation cannot resolve. If the requested artifact itself must contain a finalized contract, unexercised design authority cannot supply it. Identify each missing decision, what was checked, its impact and what would unblock delivery.
   - **Not Decision Gaps**:
     - Open questions when the task is scoped to **handing off open questions** (preserve them as undecided);
     - Tentative names or choices when leaving them tentative still permits unambiguous delivery (preserve their tentative tone; if delivery requires a firm value, treat as a Decision Gap);
     - Future unknowns that do not affect current commitments, ordinary implementation details, missing background rationale (never fabricate and never block solely for missing background), Verification Boundary, or an unspecified destination path (handled in Step 4).
   - **On any Decision Gap**: stop immediately, list every gap and why it blocks the spec, and end your turn. Do not interview, offer questionnaires, or fill in answers; ask the user to resolve the gaps first (e.g. via `grill-x` or updating source documents) and re-invoke `to-spec`.

### 4. Single Confirmation Gate (Auto-Resolved in Auto Mode)

Derive the **Verification Boundary** and resolve the **Destination Path**, then enforce **Source Protection** and the **Overwrite Guard**:

1. **Verification Boundary**:
   - *Executable code changes*: derive the testing seams. Prefer existing seams over new ones, choose the highest seam possible, and use the fewest seams needed (ideal: 1). Focus on verifying external behavior rather than implementation details.
   - *Non-code changes* (pure Markdown skills, specification/policy docs, configuration changes): do not invent artificial unit-test seams. Derive the verification method, core evaluation/walkthrough scenarios, static checks (if applicable), and acceptance boundaries.
   - *Auto-mode provenance*: in auto mode, derive the verification entry points or evaluation scenarios strictly from settled requirements and applicable repository precedents. Never turn a verification choice into a new product requirement or present it as user-confirmed.
2. **Destination Path** — resolve in strict priority order:
   1. Explicit `--output <path>` passed in the `to-spec` invocation arguments.
   2. Path convention specified in the target repository's `AGENTS.md` (if the convention uses placeholders, instantiate them with the topic/feature slug).
   3. Neither specifies a path:
      - *Default mode*: propose a concrete destination path so the user confirms both Verification Boundary and destination together.
      - *Auto mode*: instantiate a concrete path automatically — match the repository's existing `specs/` naming style if one exists, otherwise default to `specs/<feature-slug>/spec.md`. Never write to `.scratch/`.
3. **Source Protection & Overwrite Guard (hard-stop gates)**:
   - *Source Protection*: require a local destination outside persistent documentation. Compare its canonical path and file identity against every source file. If the destination points to the same file as any source document, **refuse to write** — even if the user approved overwriting — and ask for a different destination. If the destination path changes later, re-check both Source Protection and Overwrite Guard on the new path.
   - *Overwrite Guard*: if the resolved destination already exists, inspect its contents and require explicit confirmation before overwriting. Never overwrite silently. Overwrite authorization applies **only to the confirmed path and the file contents present at confirmation time**.

**Gate behavior**:

- *Default mode*: combine the Verification Boundary, Destination Path, and any Overwrite Guard warning into **one single confirmation message** and wait for approval before writing.
- *Auto mode*: once Source Protection passes, skip the routine confirmation and proceed to Step 5 if the destination does not exist; if it exists, pause for explicit overwrite approval.

### 5. Draft, Review & Write Local `spec.md`

After the user confirms (or directly in auto mode once all hard-stop gates and the Overwrite Guard pass), prepare the complete draft in memory. Do not create or overwrite the target until the review below passes.

- **Language**: write `spec.md` in the language of the current conversation; if synthesizing cross-session without a clear conversation language, match the source documents or target repository's existing documentation language.
- **Grounding**: use the repository's domain glossary vocabulary consistently throughout, and respect all applicable ADRs.
- **Format**: write clean GitHub Flavored Markdown ready to publish verbatim as an issue body if desired, and never simulate labels, status tags, or multi-person comment threads in the body.
  - Default to **no YAML frontmatter**: the first line of the file is the Markdown H1 heading (`# <Title>`), followed by section headings.
  - Include YAML frontmatter **only** when the target repository's `AGENTS.md` or the current `to-spec` invocation arguments explicitly define a YAML frontmatter schema; place it before the body following that schema verbatim, and still begin the Markdown body with `# <Title>`.
- **Paths & code in `Implementation Decisions`**: omit volatile internal file paths and implementation code snippets by default, as they go stale quickly under refactoring. Exactly two exceptions are allowed:
  1. *Prototype snippets*: if a prototype produced a decision-dense snippet (state machine, reducer, schema, type shape) that encodes a decision more precisely than prose, inline only the trimmed decision-bearing parts and briefly note that it came from a prototype.
  2. *Contract Anchor Paths*: concrete file paths that are themselves part of the change contract (such as a targeted spec/policy doc, config file, or specific skill file being created or modified).
- **Information Retention Standard (single source of truth for drafting, acceptance, and pre-write review)**: judge quality by handoff outcomes (no length or citation-count targets). Decide what to retain by asking: *"If omitted, could a fresh receiver deliver the wrong behavior, relax acceptance, expand authorization, or misapply the decision to an adjacent problem?"* Keep key conclusions directly in `spec.md` (original transcripts are for traceability only); when citing accessible repo materials, note their purpose and scope. Never require companion files, per-question ledgers, per-sentence tags, fixed boilerplate, or minimum length:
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

## User Stories
<!-- Adaptive:
- User-facing features: use stories where useful in the form
  `1. As an <actor>, I want <feature>, so that <benefit>`
  covering happy paths and key edge cases. Judge coverage by behavior alone.
- Internal refactors, tooling/scripts, or documentation/skill changes:
  replace with a numbered list of verifiable behaviors (`## Expected Behaviors`)
  instead of forced boilerplate, or omit if it adds no distinct value beyond
  Problem Statement, Solution, and Implementation Decisions. -->

## Implementation Decisions

Module, interface, architecture, schema, API contract, and key interaction decisions (following the path & code snippet rules above).

## Testing Decisions
<!-- Use `## Testing Decisions` for executable code changes, or
`## Verification Decisions` for non-code changes (Markdown skills, docs, config). -->

- Verification entry points/seams or evaluation scenarios and static checks (note provenance only when omission would affect downstream judgment — e.g. distinguishing user-confirmed boundaries from auto-selected ones; keep genuine user confirmations, and do not tag every item).
- Acceptance criteria (external behavior and contract compliance, aligned with the Information Retention Standard).
- Prior art in the repository (similar tests, verification fixtures, or precedent docs/skills), if any.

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

1. **Source → Spec**: check for omitted or weakened settled information and restore it directly in the draft; ensure prose, examples, and `Testing Decisions` / `Verification Decisions` stay consistent so acceptance never silently relaxes a settled requirement.
2. **Spec → Basis**: trace every commitment, contract, default, permission, and constraint back to a settled decision, already-formed delegated design, or applicable repository constraint. Check each open design mandate against its actual grant; strip ungrounded contracts, obsolete recommendations, and overbroad authorization claims.

Leave ordinary implementation details to development, and never fabricate or block solely for missing background rationale. If this check uncovers a genuinely blocking Decision Gap, follow Step 3 and stop without creating or overwriting `spec.md`, even if overwrite was approved.

Correct omissions and overclaims yourself and repeat both passes after corrections, including in auto mode. Once clear, **re-check sources and target immediately before writing**:

- Re-resolve and reread all local inputs. If any changed, restart synthesis and review from the new basis, renewing routine confirmation only for changed terms in default mode. Stop if inputs are no longer valid. Re-resolve the target and repeat Source Protection even if the path text is unchanged. Compare file identity as well as canonical paths to catch hard links and redirected symlinks. Never target persistent docs.
- If the resolved destination changes, repeat both guards on the new path. In default mode confirm any new destination the user has not already approved.
- If the destination was newly created during drafting, or if the previously approved file's contents changed since confirmation, leave the file untouched and pause for explicit overwrite authorization (in both default and auto modes).
- If the confirmed path and approved contents are unchanged, do not re-ask for overwrite permission; if the target still does not exist, create it normally (creating parent directories if needed).
- Write only the reviewed local Spec. Do not create side files. Verify the saved contents against the draft before reporting success.
- Note: this pre-write re-check protects against stale overwrite authorization, but does not guarantee OS-level atomic writes.

### 6. Read-Only Persistent Doc Reminder

Persistent documents (`GLOSSARY.md`, `GLOSSARY-MAP.md`, and `ADR` files) are **strictly read-only** during `to-spec`. Never create or edit them.

After writing `spec.md`:
1. Confirm the written file path. In **auto mode**, also explicitly report the chosen **Verification Boundary** (since pre-write confirmation was skipped) so all auto-resolved decisions remain transparent.
2. Check whether the synthesized context introduced any **Durable Decisions** (architecture, boundary, or cross-task policy decisions whose lifecycle outlives this single spec) or **new domain terms** not yet recorded in the target repository's glossaries or ADRs.
3. If any exist, append a clearly labeled **Pending Persistent Doc Updates (Read-Only Reminder)** section at the end of your reply listing each unrecorded durable decision and/or new term so the user can record them separately. If none exist, briefly state that no unrecorded durable decisions or new terms were detected.
