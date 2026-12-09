# Refine Mode Workflow (Targeted Diagnosis and Controlled Improvement)

## Table of Contents

- [1. Mode Boundaries and Gate Contract](#1-mode-boundaries-and-gate-contract)
- [2. Execution Steps](#2-execution-steps)
- [3. Change List Confirmation Template](#3-change-list-confirmation-template)
- [4. Regression Comparison Report Template](#4-regression-comparison-report-template)

---

## 1. Mode Boundaries and Gate Contract

- **Confirm Before Editing (Confirmation Gate)**: Never modify, create, or delete any file inside the target skill before the user explicitly confirms the change list and scope.
- **Minimal Necessary Changes**: Strictly enforce the **Payoff Threshold** and **Restraint Principles** from the **Rubric**—include only changes with clear payoff (fixing spec defects, improving trigger precision, reducing context bloat, improving script boundaries, or clarifying DoD). Refuse to split for the sake of splitting, refuse zero-payoff rephrasing, and never sneak out-of-scope "drive-by cleanups" into execution.
- **Pure Open Spec Baseline**: Always use the cross-platform **Open Spec** as the sole normative baseline. Never read the target repository's `AGENTS.md` to allowlist private directories; never add **Host Extension** metadata by default, and never silently remove existing **Host Extensions** the user intentionally kept (when host extensions are encountered, conditionally read the cross-platform portability quick reference and explain the compatibility impact).
- **Lightweight Scope**: Focus on the "deterministic **Static Check** + semantic root-cause diagnosis + controlled edits + regression comparison" loop. Do not introduce multi-subagent blind evaluations, HTML review dashboards, or automated trigger optimization loops (post-hoc session analysis belongs to `session-log`).

## 2. Execution Steps

### Step 1: Deterministic Static Check (Capture Baseline)

Run the deterministic script directly first to capture the pre-edit baseline; do not count lines or check broken links by eye:

```bash
node <skill-craft-dir>/scripts/check_skill.mjs <target-skill-dir> --json
```

Record the baseline metrics (`skillMdTotalLines`, `skillMdBodyLines`, `estimatedBodyTokens`, `referenceFiles`, `scriptFiles`, `assetFiles`), **Severity** counts, and `findings` list for the before/after comparison in Step 4.

### Step 2: Targeted Diagnosis and Root-Cause Analysis

1. Read the full target `SKILL.md`, and read relevant `references/` docs and `scripts/` files on demand based on user requests or static findings.
2. Combine user-reported issues, improvement goals, or empirical feedback with the 8-dimension **Rubric** (Dimensions 1–8) to identify root causes rather than surface symptoms:
   - Trigger inaccuracy: distinguish missing intent phrases in `description` (under-trigger), overly broad boundaries (over-trigger), and missing body constraints;
   - Context bloat: distinguish redundant textbook explanations or repeated preamble from conditional branch rules that belong in single-depth `references/`;
   - Execution fragility: evaluate whether mechanical calculations or error-prone logic should move into `scripts/`, or whether scripts need clearer errors and `--help` (Solve, don't punt);
   - Structure and link defects: merge objective `Blocker` / `Major` / `Minor` findings from the static check.
3. If **Host Extensions** are detected or discussed (Claude Code frontmatter extension fields or Codex `agents/openai.yaml`), conditionally read the cross-platform portability quick reference and apply consistent guidance.
4. Filter every candidate change through the **Payoff Threshold** and **Restraint Principles**. If the target skill is already sound with no substantive issues, report that honestly instead of inventing changes.

### Step 3: Present Minimal Necessary Change List (Confirmation Gate)

1. Output a compact proposal using the "Change List Confirmation Template" below, clearly stating: **Baseline Summary**, **Numbered Change List** (each with affected files, change summary, and rationale/evidence), and **Good Designs to Keep Unchanged** (if any).
2. Include **3–5** positive/negative trigger examples (`should-trigger` / `should-not-trigger`) on demand **only** if the user explicitly asks or if a `description` rewrite has a clear over-trigger/under-trigger boundary dispute.
3. Pause disk writes and wait for explicit scope confirmation (e.g. "apply all" or "only items 1 and 2").

### Step 4: Controlled Execution and Regression Comparison

1. **Execute Strictly Within Approved Scope**: Apply only user-approved items without expanding scope; use forward slashes `/` in all document references and paths.
2. **Maintain Progressive Disclosure Hygiene**: When adding or refactoring `references/` files, keep them strictly single-depth linked from `SKILL.md` (no cross-links between `references/` files), document loading triggers in `SKILL.md`, and place a TOC near the top of files exceeding `100` lines.
3. **Verify Script Changes by Running Them**: If any executable script in `scripts/` is added or modified, run it to verify the main path, error messages on invalid input, and exit codes (including `--help`).
4. **Re-Run Static Check and Compare**: After edits complete, re-run:
   ```bash
   node <skill-craft-dir>/scripts/check_skill.mjs <target-skill-dir> --json
   ```
   If any new `Blocker` or unexpected `Major` is introduced (such as broken links, nested references, or line-limit breaches), fix it within the approved scope and re-run until clean. Finally, output the objective metric deltas and completed items using the "Regression Comparison Report Template".

## 3. Change List Confirmation Template

```markdown
## Refine Change Proposal: <skill-name>

### Baseline and Root-Cause Summary
- **Target path**: `<target-skill-dir>`
- **Baseline metrics**: `SKILL.md` X total lines (Y body lines, ~Z estimated tokens) | `references/` A, `scripts/` B, `assets/` C
- **Static check**: `Blocker: n` / `Major: n` / `Minor: n` / `Info: n`
- **Core root causes**: <1–3 sentences summarizing the primary root causes>

### Minimal Necessary Change List (Awaiting Confirmation)
1. **[<Severity or User Request>] <Short Change Title>**
   - **Affected files**: `<relative-path>`
   - **Change summary**: <concrete additions/removals/edits>
   - **Evidence and rationale**: <static rule or Rubric Dimension N, plus expected payoff>

2. ...

### Designs Recommended to Keep Unchanged
- <optional: proven design choices worth preserving to avoid regressions>

---
Please confirm the execution scope (e.g. "apply all" or "only items 1 and 3"); files will be modified only after confirmation.
```

## 4. Regression Comparison Report Template

```markdown
## Refine Completed and Regression Comparison: <skill-name>

### Completed Items
- Applied: <numbered list and brief summary of user-approved items applied>
- Script verification: <commands run and results if scripts changed; otherwise "No script changes">

### Static Check Before / After
| Metric | Before | After | Delta |
| :--- | :--- | :--- | :--- |
| `SKILL.md` body lines | X | Y | +/-Δ |
| Estimated body tokens | ~X | ~Y | +/-Δ |
| `Blocker` / `Major` / `Minor` / `Info` | a / b / c / d | a' / b' / c' / d' | <e.g. broken links cleared, Majors cleared> |
| Resource files (refs / scripts / assets) | r / s / a | r' / s' / a' | +/-Δ |

### Remaining Notes
- <factually list any remaining `Info` notices or deferred items; write "None" if none>
```
