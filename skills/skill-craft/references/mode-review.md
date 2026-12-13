# Review Mode Workflow (Strictly Read-Only Audit)

## Table of Contents

- [1. Mode Boundaries and Read-Only Contract](#1-mode-boundaries-and-read-only-contract)
- [2. Execution Steps](#2-execution-steps)
- [3. Structured Read-Only Report Template](#3-structured-read-only-report-template)
- [4. Lightweight Trigger Examples](#4-lightweight-trigger-examples)
- [5. Same-Session Follow-Up Fixes](#5-same-session-follow-up-fixes)

---

## 1. Mode Boundaries and Read-Only Contract

- **Strictly Read-Only by Default**: During the review report stage, never modify, create, or delete any file inside the target skill.
- **Pure Open Spec Baseline**: Never read the target repository's `AGENTS.md` to exempt private directories. Report non-standard helper directories such as `tests/` or `agents/` and known **Host Extensions** factually as `Info` so cross-platform differences are never hidden.
- **Lightweight Scope**: Focus on the "deterministic **Static Check** + 8-dimension semantic review" loop. Do not spawn multi-subagent blind evaluations, HTML review dashboards, or automated trigger optimization loops.

## 2. Execution Steps

### Step 1: Deterministic Static Check (Run Silently)

Run the deterministic script first to obtain objective facts; do not count lines or check broken links by eye:

```bash
node <skill-craft-dir>/scripts/check_skill.mjs <target-skill-dir> --json
```

Record the returned metrics (`skillMdTotalLines`, `skillMdBodyLines`, `estimatedBodyTokens`, `referenceFiles`, `scriptFiles`, `assetFiles`), **Severity** counts, and full `findings` list.

### Step 2: Read the Target and Perform Semantic Review

1. Read the full target `SKILL.md`; read key `references/` docs on demand, and perform a lightweight inspection of `scripts/` (checking for clear error handling, `--help`, and adherence to Solve, don't punt).
2. Evaluate semantically against the 8-dimension **Rubric** (Dimensions 1–8), focusing on high-value dimensions that static scripts cannot cover:
   - Trigger precision (`description` What / When clarity, under-trigger and over-trigger risks);
   - Conciseness and precision (textbook bloat, terminology drift, stacked equivalent options without a default, or overused ALL-CAPS `MUST`/`ALWAYS`);
   - Degrees of freedom calibration and script boundaries (whether fragile or repetitive mechanical logic belongs in scripts, and whether instructions distinguish "run" from "read");
   - Progressive disclosure soundness (whether each reference specifies "when to read", while honoring the Payoff Threshold and refusing to split for the sake of splitting);
   - Cross-platform hygiene and lightweight DoD (no hardcoded time-sensitive branches, no one-off context pollution, clear and verifiable completion criteria).
3. If the static check or target directory surfaces **Host Extensions** (Claude Code frontmatter fields, `agents/openai.yaml`, or host-specific runtime syntax), conditionally read the cross-platform portability quick reference and apply consistent guidance.

### Step 3: Merge, Deduplicate, and Output the Structured Read-Only Report

1. Merge and deduplicate static and semantic findings, sort strictly by **`Blocker` > `Major` > `Minor` > `Info`**, and number them sequentially so the user can pick items by number.
2. Self-check every item against the **Restraint Principles**: drop rephrasing suggestions with no clear payoff. If there are no substantive `Blocker`/`Major`/`Minor` issues, conclude directly with "Pass — no changes needed" (while still listing any `Info` notices factually).
3. Output the report using the template below without modifying any files.

## 3. Structured Read-Only Report Template

```markdown
## Skill Review Report: <skill-name>

### Overview
- **Target path**: `<target-skill-dir>`
- **Size metrics**: `SKILL.md` X total lines (Y body lines, ~Z estimated tokens) | `references/` A, `scripts/` B, `assets/` C
- **Static check**: `Blocker: n` / `Major: n` / `Minor: n` / `Info: n`
- **Overall verdict**: <Pass — no changes needed / Minor optimizations recommended / Defects to fix>

### Severity-Classified Findings

> If there are no substantive issues, state "No substantive issues; no changes needed" (briefly list any `Info` compatibility or structural notices if present).

1. **[Blocker] <Short Title>**
   - **Location**: `<relative-path>:<line-or-section>`
   - **Basis**: Dimension <N> (<Dimension Name>)
   - **Issue**: <concrete fact and impact>
   - **Suggested fix**: <actionable change or concise rewrite snippet>

2. **[Major] <Short Title>**
   - **Location**: ...
   - **Basis**: ...
   - **Issue**: ...
   - **Suggested fix**: ...

### What Works Well
- <1–3 concrete design choices worth preserving to avoid accidental removal>

---
To apply fixes directly from this report, specify the severity levels or item numbers to adopt (e.g. "fix Blockers and items 2, 3" or "adopt all").
```

## 4. Lightweight Trigger Examples

Do not include trigger examples by default on every review. Add a "Trigger Boundary Calibration Examples" subsection to the report **only** when either condition holds:

1. The user explicitly asks to inspect or validate trigger boundaries;
2. Semantic review finds a clear over-trigger or under-trigger ambiguity in `description`.

Generate **3–5** realistic positive and negative examples (at least 2 `should-trigger` and 1–2 easily confused `should-not-trigger` cases), each with a one-sentence rationale to help the user decide whether to revise `description`.

## 5. Same-Session Follow-Up Fixes

If, after reading the report, the user explicitly picks some or all items to adopt in the same session (e.g. "fix Blockers only", "adopt items 1 and 3", or "fix all"):

1. **Follow through directly without re-entering Refine**: Limit edits strictly to the user-confirmed items; do not bundle unconfirmed extra rewrites.
2. Apply the shared Safe Verification and Retries rules only to adopted fixes. Report actual results, simulated coverage, skipped checks, remaining findings and reasons for stopping.
3. **Re-run static check and report deltas**: After edits complete, re-run `check_skill.mjs <target-skill-dir> --json` and present a concise before/after comparison table (`SKILL.md` body lines and estimated token deltas, severity counts, and broken-link clearance) without silently expanding scope.
