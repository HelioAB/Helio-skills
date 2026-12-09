# skill-craft 8-Dimension Review and Design Rubric

## Table of Contents

- [1. Static Check and Semantic Review Division](#1-static-check-and-semantic-review-division)
- [2. Four-Tier Severity Definitions](#2-four-tier-severity-definitions)
- [3. Eight Orthogonal Review and Design Dimensions](#3-eight-orthogonal-review-and-design-dimensions)
- [4. Payoff Threshold](#4-payoff-threshold)
- [5. Restraint Principles](#5-restraint-principles)

---

## 1. Static Check and Semantic Review Division

- **Static Check (Deterministic Script)**: Handles all objectively verifiable mechanical checks—`SKILL.md` presence, YAML frontmatter validity and field compliance, body line count and estimated tokens, relative links and path slashes, single-depth reference nesting, orphan reference files, long-reference TOCs, placeholder remnants, and root-level non-standard entry classification.
- **Semantic Review (LLM)**: Handles judgments requiring understanding of intent, context cost, and engineering trade-offs—trigger precision, conciseness, degrees-of-freedom calibration, script vs. prose boundaries, anti-pattern detection, and Definition of Done (DoD) clarity.
- When merging outputs, preserve objective static check facts and deduplicate; never re-count lines by eye or manually re-verify mechanical rules already covered by the script.

## 2. Four-Tier Severity Definitions

| Severity | Criteria | Typical Examples |
| :--- | :--- | :--- |
| **`Blocker`** | Breaks minimum **Open Spec** usability or guarantees execution failure | Missing `SKILL.md`, invalid YAML frontmatter, invalid `name` or directory mismatch, empty or oversized `description`, broken relative path links |
| **`Major`** | Significantly harms triggering, context efficiency, structural compliance, or cross-platform usability | Body `>= 500` lines or `>= 5,000` tokens, two-level nested `references/` links, orphan `references/` files, root `README.md`/`CHANGELOG.md`, Windows backslash paths, unknown invalid frontmatter keys, severely over-broad or over-narrow trigger description |
| **`Minor`** | Lightweight improvement with clear, explainable payoff | Body `301–499` lines, reference file over `100` lines missing a top TOC, localized textbook fluff or redundant phrasing, under-specified DoD, parallel options that can be simplified |
| **`Info`** | Objective compatibility or structural notice; not a spec violation | Known **Host Extension** frontmatter fields, Codex `agents/openai.yaml`, non-standard helper directories such as `tests/`, internal `scripts/` or `assets/` modules not directly mentioned in `SKILL.md` |

## 3. Eight Orthogonal Review and Design Dimensions

### Dimension 1: Spec & Structure

- **Key points**: `SKILL.md` exists with exact casing; valid YAML frontmatter; compliant `name` (1–64 chars, lowercase letters/digits/hyphens, no leading/trailing `-` or `--`, matches parent directory, no reserved words `anthropic`/`claude`); non-empty `description` `<= 1,024` chars without `<` or `>`; no leftover scaffolding placeholders; no non-agent anti-pattern docs such as `README.md` or `CHANGELOG.md`.
- **Division**: Primarily covered by **Static Check**; semantic layer verifies that directory organization fits the skill's responsibilities.
- **Typical severity**: `Blocker` / `Major`.

### Dimension 2: Link & Path Integrity

- **Key points**: All relative links and backticked relative paths in `SKILL.md` and `references/` resolve to existing files; paths consistently use forward slashes `/`; no orphan files under `references/`; MCP tool calls use fully qualified `ServerName:tool_name` names.
- **Division**: **Static Check** covers relative paths, backslashes, and orphan files; semantic layer verifies MCP fully qualified names and path clarity in command templates.
- **Typical severity**: `Blocker` / `Major`.

### Dimension 3: Progressive Disclosure & Context Economy

- **Key points**: `SKILL.md` body `< 500` lines (`301–499` lines gets a `Minor` warning) and estimated `< 5,000` tokens; all reference files stay strictly **single-depth** linked directly from `SKILL.md` with no chaining across `references/`; reference files over `100` lines include a top Table of Contents (TOC); `SKILL.md` states **when to read** each referenced file; adheres to the Payoff Threshold below.
- **Division**: **Static Check** validates line count, token estimate, nesting depth, orphan files, and TOC; semantic layer evaluates split boundaries and loading condition clarity.
- **Typical severity**: `Major` / `Minor`.

### Dimension 4: Trigger Precision

- **Key points**: `description` clearly states **What** the skill does and **When** to use it in the third person; includes authentic user intent phrases to prevent under-triggering while setting necessary boundaries to prevent over-triggering; explicit-only or high-side-effect skills declare clear invocation boundaries.
- **Division**: LLM semantic review; add 3–5 positive/negative trigger examples (`should-trigger` / `should-not-trigger`) on demand only when requested by the user or when boundaries are clearly ambiguous.
- **Typical severity**: `Major` / `Minor`.

### Dimension 5: Conciseness & Precision

- **Key points**: Follow the "the model is already smart" principle to remove generic background and textbook explanations; favor clear imperative sentences and briefly explain constraint motivation (Explain the why) instead of plastering ALL-CAPS `MUST`/`ALWAYS`/`NEVER` (which causes overfitting); keep terminology consistent; specify a single default path plus necessary exceptions rather than stacking equivalent options that force the model to hedge.
- **Division**: LLM semantic review.
- **Typical severity**: `Major` / `Minor`.

### Dimension 6: Degrees of Freedom & Scripts

- **Key points**: Match instruction rigidity to task fragility—high-freedom heuristics for open judgment, medium-freedom skeletons/templates for standard workflows, low-freedom deterministic `scripts/` for fragile or repetitive computation; scripts satisfy **Solve, don't punt** (graceful errors, `--help` support, no raw uncaught stack traces); `SKILL.md` clearly distinguishes "run script directly" from "read script"; complex multi-step workflows include checklists or a "plan–validate–execute" error-prevention loop.
- **Division**: LLM semantic review + lightweight code and `--help` spot-check of `scripts/` when needed.
- **Typical severity**: `Major` / `Minor`.

### Dimension 7: Anti-Patterns & Cross-Platform Hygiene

- **Key points**: No hardcoded time-sensitive branches in the main workflow (e.g. "before date X use A, after use B"); no one-off task context hardcoded into a reusable skill; accurately separate **Open Spec** violations from **Host Extensions** (Claude Code frontmatter fields and Codex `agents/openai.yaml` are `Info` only—see the cross-platform portability quick reference).
- **Division**: **Static Check** flags host extensions and non-standard directories; LLM semantic review catches time-sensitive hardcoding, host-specific runtime syntax coupling, and one-off context pollution.
- **Typical severity**: `Minor` / `Info` (escalate to `Major` if it causes silent cross-platform execution failure).

### Dimension 8: Definition of Done & Verifiability (Lightweight)

- **Key points**: Output format, deliverable shape, or Definition of Done (DoD) is clear and verifiable with no ambiguous endings; do not force lightweight skills to adopt automated eval frameworks or heavy benchmarking pipelines.
- **Division**: LLM semantic review.
- **Typical severity**: `Minor` (as needed).

## 4. Payoff Threshold

Progressive disclosure aims to eliminate context bloat and irrelevant branch noise, not to chase multi-file layouts mechanically:

- Short, single-responsibility, cohesive skills (e.g. `< 150` lines without large conditional branches) are usually better kept as a single `SKILL.md`; forced splitting only adds read turns and fragmentation cost.
- Split content into single-depth `references/` only when a section is substantial, belongs to a specific mode or conditional branch, or noticeably distracts from the main path.

## 5. Restraint Principles

- **No Suggestion Without Clear Payoff**: Every recommendation must articulate concrete value in trigger precision, context efficiency, execution correctness, or maintainability.
- **Refuse Compulsive Rephrasing**: Do not rewrite already-clear sentences just to manufacture findings, and do not mechanically inject harsher modals.
- **Allow Direct Passes**: When both the static check and the 8-dimension semantic review find no substantive issues, conclude directly with "Pass — no changes needed" to avoid low-signal noise.
