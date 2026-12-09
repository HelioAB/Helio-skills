---
name: to-spec
description: Synthesize a converged discussion or self-contained source document(s) into a local task specification (spec.md) after pre-flight redundancy/prior-rejection checks, decision-gap validation, and a single verification-boundary confirmation. Supports an explicit auto mode (auto or --auto argument) to skip routine pre-write confirmation while preserving all hard-stop gates and overwrite protection. Use ONLY when the user explicitly invokes to-spec by name (e.g. /to-spec, $to-spec, /to-spec auto, or $to-spec --auto); never auto-invoke mid-discussion or from natural language alone.
disable-model-invocation: true
---

# To-Spec — Local-First Spec Synthesizer

Synthesize already-settled decisions and codebase understanding into a clean local `spec.md`. Self-contained and local-only: do not interview the user, do not modify persistent documentation, do not call or couple to any external tracker, and do not depend on external configuration layers.

## Execution Modes

- **Default (interactive) mode**: active whenever neither `auto` nor `--auto` is passed. All steps and pre-write confirmations run unchanged.
- **Auto mode**: active **only** when the invocation arguments contain the standalone token `auto` or `--auto` (case-insensitive, in any position — e.g. `/to-spec auto path/to/notes.md` or `$to-spec path/to/notes.md --auto`; never match substrings inside file paths or filenames).
  - **Never activate implicitly** from natural language in the conversation context.
  - **What auto mode skips**: only the routine pre-write confirmation of the **Verification Boundary** and destination path in Step 4.
  - **Hard-stop gates that remain strictly enforced in auto mode**: Step 2 **Redundancy Check** and **Prior-Rejection Check**, Step 3 **Decision Gap Check**, and the Step 4 **Overwrite Guard** when the target `spec.md` already exists.

## Workflow

Execute these steps in strict order without introducing multi-round interviews.

### 1. Context & Repository Discovery

- **Input modes**:
  - *In-session*: use the current conversation context (for example, immediately after `grill-x` or a design discussion).
  - *Cross-session*: read all user-provided self-contained source documents (interview notes, research notes, design memos) in full.
- **Repository discovery**:
  - Read `AGENTS.md` (if present) for repository conventions, spec destination rules, and any explicit frontmatter schema.
  - Discover and read relevant persistent docs if present: `GLOSSARY-MAP.md`, `GLOSSARY.md` (including domain glossaries such as `docs/domains/<ctx>/GLOSSARY.md` or legacy `docs/domains/<ctx>.md`), and applicable `ADR` directories (`docs/adr/`, `docs/domains/<ctx>/adr/`, `<pkg>/docs/adr/`, etc.).
  - Inspect relevant parts of the codebase: existing modules, interfaces, and test or verification precedents.
- **Graceful degradation**: if the target repository lacks `AGENTS.md`, glossaries, ADRs, or exclusion logs, proceed normally using whatever code and docs exist. Never require a repository to adopt a doc layout first.

### 2. Pre-flight Checks

Run both checks **before** validating decision gaps or proposing a verification boundary, skipping any check source that does not exist in the repository:

1. **Redundancy Check**: Search the codebase by **domain concepts** (using glossary terms when available rather than literal request wording) to see whether the requested behavior is already implemented.
2. **Prior-Rejection Check**: Search relevant ADRs and any repository exclusion records (such as `.out-of-scope/`) to see whether this proposal or approach was previously rejected.

**If either check hits, finish both checks and then pause (hard-stop gate in both default and auto modes).** Present all findings with concrete evidence — code locations and a brief summary for existing implementations, or the ADR/exclusion path and rationale for prior rejections — and ask the user whether to **abort** or **explicitly override and continue** (for example, to extend/replace existing behavior or revisit a rejected proposal because its premises changed). Do not continue until the user answers. If overridden, reflect the override context in the resulting spec.

### 3. Decision Gap Check

Applies identically to both in-session and cross-session modes.

Check whether any critical decision needed to produce a complete, unambiguous spec is still unsettled (scope boundaries, external behavior, or architectural/interface contracts). Do not treat minor implementation details that can be settled during implementation, the **Verification Boundary**, or an unspecified destination path as decision gaps — the latter two are handled in Step 4.

**If any Decision Gap exists, stop immediately (hard-stop gate in both default and auto modes).** List every gap clearly (what is undecided and why it blocks the spec) and end your turn. Do not start an interview, offer design questionnaires, or invent answers; ask the user to resolve the gaps first (for example, via `grill-x` or by updating the source documents) and re-invoke `to-spec`.

### 4. Single Confirmation Gate (Auto-Resolved in Auto Mode)

Derive the **Verification Boundary** and resolve the **Destination Path**, then enforce the **Overwrite Guard**:

1. **Verification Boundary**:
   - *Executable code changes*: derive the testing seams. Prefer existing seams over new ones, choose the highest seam possible, and use the fewest seams needed (ideal: 1). Focus on verifying external behavior rather than implementation details.
   - *Non-code changes* (pure Markdown skills, specification/policy docs, configuration changes): do not invent artificial unit-test seams. Derive the verification method, core evaluation/walkthrough scenarios, static checks (if applicable), and acceptance boundaries.
2. **Destination Path** — resolve in strict priority order:
   1. Explicit path passed in the `to-spec` invocation arguments.
   2. Path convention specified in the target repository's `AGENTS.md` (if the convention uses placeholders, instantiate them with the topic/feature slug).
   3. Neither specifies a path:
      - *Default mode*: propose a concrete destination path so the user confirms both Verification Boundary and destination together.
      - *Auto mode*: instantiate a concrete path automatically — match the repository's existing `specs/` naming style if one exists, otherwise default to `specs/<feature-slug>/spec.md`. Never write to `.scratch/`.
3. **Overwrite Guard (hard-stop gate in both default and auto modes)**: if the resolved destination `spec.md` already exists, always pause and ask for explicit confirmation before overwriting. Never overwrite silently.

**Gate behavior**:

- *Default mode*: combine the Verification Boundary, Destination Path, and any Overwrite Guard warning into **one single message** and wait for the user's approval before writing.
- *Auto mode*: if the destination `spec.md` does not already exist, skip the routine confirmation message and proceed directly to Step 5. If the destination file already exists, the Overwrite Guard still pauses and waits for user confirmation.

### 5. Synthesize & Write Local `spec.md`

After the user confirms (or directly in auto mode once all hard-stop gates and the Overwrite Guard pass), write `spec.md` to the resolved path (creating parent directories if needed).

- **Language**: write `spec.md` in the language of the current conversation; if synthesizing cross-session without a clear conversation language, match the source documents or target repository's existing documentation language.
- **Grounding**: use the repository's domain glossary vocabulary consistently throughout, and respect all applicable ADRs.
- **Format**: write clean GitHub Flavored Markdown starting with `# <Title>` followed by section headings, ready to publish verbatim as an issue body if desired.
  - Default to **no YAML frontmatter**, and never simulate labels, status tags, or multi-person comment threads in the body.
  - Include YAML frontmatter **only** when the target repository's `AGENTS.md` or the current `to-spec` invocation arguments explicitly define a frontmatter schema; follow that schema verbatim.
- **Paths & code in `Implementation Decisions`**: omit volatile internal file paths and implementation code snippets by default, as they go stale quickly under refactoring. Exactly two exceptions are allowed:
  1. *Prototype snippets*: if a prototype produced a decision-dense snippet (state machine, reducer, schema, type shape) that encodes a decision more precisely than prose, inline only the trimmed decision-bearing parts and briefly note that it came from a prototype.
  2. *Contract Anchor Paths*: concrete file paths that are themselves part of the change contract (such as a targeted spec/policy doc, config file, or specific skill file being created or modified).

Use the following template, adapting sections to the task type:

```md
# <Clear, concise task title>

## Problem Statement

The problem from the user's or operator's perspective.

## Solution

The solution from the user's or operator's perspective.

## User Stories
<!-- Adaptive:
- User-facing features: an extensive numbered list in the form
  `1. As an <actor>, I want <feature>, so that <benefit>`
  covering happy paths and key edge cases.
- Internal refactors, tooling/scripts, or documentation/skill changes:
  replace with a numbered list of verifiable behaviors (`## Expected Behaviors`)
  instead of forced boilerplate, or omit if it adds no distinct value beyond
  Problem Statement, Solution, and Implementation Decisions. -->

## Implementation Decisions

Module, interface, architecture, schema, API contract, and key interaction decisions (following the path & code snippet rules above).

## Testing Decisions
<!-- Use `## Testing Decisions` for executable code changes, or
`## Verification Decisions` for non-code changes (Markdown skills, docs, config). -->

- What makes a good test or verification here (external behavior and contract
  compliance, not implementation details).
- Confirmed modules/seams to test, or confirmed evaluation scenarios, static
  checks, and acceptance boundaries.
- Prior art in the repository (similar tests, verification fixtures, or
  precedent docs/skills), if any.

## Out of Scope

Explicitly excluded items and boundaries.

## Further Notes

Supplemental context, links/references to relevant glossaries or ADRs,
pre-flight override notes (if any), and non-blocking caveats.
```

Omit the HTML instructional comments from the generated `spec.md`.

### 6. Read-Only Persistent Doc Reminder

Persistent documents (`GLOSSARY.md`, `GLOSSARY-MAP.md`, and `ADR` files) are **strictly read-only** during `to-spec`. Never create or edit them.

After writing `spec.md`:
1. Confirm the written file path. In **auto mode**, also explicitly report the chosen **Verification Boundary** (since pre-write confirmation was skipped) so all auto-resolved decisions remain transparent.
2. Check whether the synthesized context introduced any **Durable Decisions** (architecture, boundary, or cross-task policy decisions whose lifecycle outlives this single spec) or **new domain terms** not yet recorded in the target repository's glossaries or ADRs.
3. If any exist, append a clearly labeled **Pending Persistent Doc Updates (Read-Only Reminder)** section at the end of your reply listing each unrecorded durable decision and/or new term so the user can record them separately. If none exist, briefly state that no unrecorded durable decisions or new terms were detected.
