# Create Mode Workflow (Structural Planning, Confirmation Gate, and Self-Checked Authoring)

## Table of Contents

- [1. Mode Boundaries and Pure Open Spec Constraints](#1-mode-boundaries-and-pure-open-spec-constraints)
- [2. Three-Tier Handoff Guardrail with grill-x](#2-three-tier-handoff-guardrail-with-grill-x)
- [3. Execution Steps](#3-execution-steps)
- [4. Lightweight Trigger Examples](#4-lightweight-trigger-examples)
- [5. Concise Structural Proposal and Self-Check Report Templates](#5-concise-structural-proposal-and-self-check-report-templates)

---

## 1. Mode Boundaries and Pure Open Spec Constraints

- **No Multi-Round Requirements Interviews**: Accept business context from the user or an upstream workflow such as `grill-x`. This mode accepts already-clarified input, or performs at most one minimal confirmation for skill engineering parameters that directly affect disk layout.
- **Pure Open Spec Output**: Organize directories strictly under the cross-platform **Open Spec** (`SKILL.md` required; `references/`, `scripts/`, `assets/` added only on demand). Use only standard frontmatter fields (`name`, `description`, etc.) by default; never generate Claude Code host-extension fields or OpenAI Codex `agents/openai.yaml` by default. Only when the user explicitly requests or discusses **Host Extensions**, conditionally read the cross-platform portability quick reference and explain the compatibility impact.
- **Do Not Hardcode Host Repository Directories**: Never assume or hardcode a host repository's private directory conventions. If the user has not specified a target path, provide an explicit suggested path in the structural proposal for the user to approve.
- **Author Directly to Spec**: Do not rely on scaffolding init scripts. After confirmation, write complete files directly with zero placeholder remnants, and do not generate non-agent documentation such as `README.md` or `CHANGELOG.md`.
- **Confirm Before Writing (Confirmation Gate)**: Never create directories or write any files before the user explicitly approves the concise structural proposal.

## 2. Three-Tier Handoff Guardrail with grill-x

When entering **Create mode**, classify input clarity into one of three tiers:

| Tier | Input Characteristics | Action |
| :--- | :--- | :--- |
| **Tier 1: Clear Input** | The user provides a spec document, converged design summary, explicit requirements, or wants to capture a workflow already proven in the current conversation | **Proceed directly to structural planning**: extract goals, trigger context, inputs/outputs, and constraints, and output the concise structural proposal without re-interviewing |
| **Tier 2: Missing Engineering Parameters Only** | Business goals and core workflow are clear, but skill engineering parameters that directly affect authoring are missing (target output path, positive/negative trigger boundaries, script vs. prose split) | **Single minimal targeted confirmation**: do not start a multi-round Q&A; fold the missing items and recommended defaults into the concise structural proposal for one-shot confirmation or adjustment |
| **Tier 3: Major Business Ambiguity** | The goal, scope or workflow is too vague to choose a design | Pause authoring. Ask 1–3 questions that change the design, such as what task to automate, what input to accept and what output counts as success. Offer `grill-x` if available. Always allow the user to supply context directly in one reply. |

When `grill-x` is unavailable, use the same questions without requiring another tool. Avoid a multi-round interview. Once the goal is clear, use Tier 1 or 2. If explicitly asked to skip clarification, state assumptions in a minimal proposal. The path and confirmation gate still apply.

## 3. Execution Steps

### Step 1: Input Triage and Requirements Extraction

1. Apply the Section 2 three-tier handoff guardrail to determine the path; pause at Tier 3 until the user provides context or requests a proposal with assumptions.
2. Extract the core elements from the user's spec, consensus summary, or current conversation workflow:
   - Core responsibilities and explicit non-goals;
   - Trigger context (authentic intent phrases, whether explicit-only invocation is required) and exclusion boundaries;
   - Input/output formats, Definition of Done (DoD), and verifiable criteria;
   - Repetitive mechanical or fragile steps (evaluate whether to push down into `scripts/`).

### Step 2: Plan and Present the Concise Structural Proposal (Confirmation Gate)

Design the structure against the 8-dimension **Rubric**, and before writing any file, output a compact proposal using the Section 5 template awaiting user confirmation. It must include:

1. **Target Output Path**: Restate for confirmation if provided by the user; otherwise suggest an explicit path grounded in the current workspace (without hardcoding host-repo private directories) for the user to approve.
2. **Directory Layout and File Split (Respect the Payoff Threshold)**:
   - Keep short, single-responsibility skills without large conditional branches (e.g. `< 150` lines) as a single `SKILL.md`; refuse to split for the sake of splitting.
   - Prefer direct links to `references/` only when substantial volume or mode/conditional branches exist, and document when to read each file.
   - Add `scripts/` only when repetitive mechanical checks, format conversions, or fragile calculations exist, and specify each script's responsibility and invocation.
3. **Pure Open Spec `name` and `description` Draft**:
   - `name`: Exact match with the target directory name, 1–64 characters, lowercase letters/digits/hyphens only, no leading/trailing `-` or consecutive `--`.
   - `description`: Third-person statement of **What** it does, **When** to use it, and exclusion boundaries; `<= 1,024` characters. If explicit-only invocation is needed, state it only in the `description` wording by default.
   - Optional Open Spec fields (include only when needed): `metadata` must be a string-to-string YAML mapping (quote numeric or boolean scalars, e.g. `metadata: { version: "1" }`); `allowed-tools` must be a space-delimited string (e.g. `allowed-tools: Read Write`), not a YAML list.
4. **Core Workflow Skeleton and Degrees of Freedom**: Summarize the `SKILL.md` section outline, high/medium/low freedom calibration, rationale for script boundaries, key guardrails, and lightweight DoD.
5. **Minimal Engineering Confirmations (if any)**: Consolidate engineering decisions needing user confirmation alongside recommended defaults.

Pause disk writes and wait for explicit user approval before executing Step 3.

### Step 3: Author Directly to Spec

After user confirmation, create and write all files directly while enforcing these guardrails:

- **Concise and Precise**: Follow the "the model is already smart" principle to strip generic textbook explanations; favor imperative sentences and briefly explain the why behind constraints instead of spamming ALL-CAPS `MUST`/`ALWAYS`; provide a single default path plus necessary exceptions.
- Use forward slashes for paths. Treat direct links and TOCs as engineering guidance. Link required material from `SKILL.md` with loading conditions so readers find it in one step. Keep useful optional cross-links. For files over 100 lines, add a TOC when it reduces lookup time. Sequential guides may need none.
- **Script Engineering Quality**: If `scripts/` includes executable scripts, follow **Solve, don't punt** (graceful errors, `--help` support, explicit exit codes, no uncaught raw stack traces), and clearly distinguish in `SKILL.md` between running a script directly versus reading it.
- **Zero Remnants and Pure Open Spec**: Leave no scaffolding placeholders, generate no redundant documentation, and never inject unconfirmed **Host Extensions**.

### Step 4: Script Verification and Static Self-Check

1. Apply the shared Safe Verification and Retries rules to newly created scripts.
2. **Static Self-Check**: Run the deterministic static check script against the newly created directory:
   ```bash
   node <skill-craft-dir>/scripts/check_skill.mjs <new-skill-dir> --json
   ```
3. Correct actionable findings within the confirmed proposal and recheck under the shared retry limits.
4. Deliver the file manifest, script verification results, and static check metrics using the Section 5.2 report template.

## 4. Lightweight Trigger Examples

Do not include trigger examples by default on every creation. Add a "Trigger Boundary Calibration Examples" subsection to the concise structural proposal **only** when either condition holds:

1. The user explicitly asks for trigger test examples;
2. The `description` boundary has a clear over-trigger or under-trigger ambiguity.

Provide **3–5** realistic examples (covering both `should-trigger` and easily confused `should-not-trigger` cases), each with a one-sentence rationale.

## 5. Concise Structural Proposal and Self-Check Report Templates

### 5.1 Concise Structural Proposal Template (Confirmation Gate)

````markdown
## Create Structural Proposal: <skill-name>

### 1. Target Output Path
- **Suggested path**: `<explicit-target-dir>` (specify a different path if preferred)

### 2. Directory Layout and File Split
- `<skill-name>/SKILL.md`: <responsibility and estimated size; if single-file, briefly explain why>
- `<optional references/...>`: <responsibility and loading trigger; omit if unnecessary>
- `<optional scripts/...>`: <deterministic script responsibility and invocation; omit if unnecessary>

### 3. Frontmatter Draft (Pure Open Spec)
```yaml
---
name: <skill-name>
description: <Third-person description of What, When, and exclusion boundaries>
---
```

### 4. Core Workflow Skeleton and Degrees of Freedom
- **Section outline**: <ordered list of core sections and steps>
- **Freedom and guardrails**: <high/medium/low freedom split, key confirmation boundaries, and verifiable DoD>

### 5. Engineering Items to Confirm (optional; omit if none)
- <1–3 consolidated engineering parameters affecting authoring, with recommended defaults>

---
Please confirm this proposal (or indicate any path, structure, or wording adjustments); files will be written only after confirmation.
````

### 5.2 Authoring and Self-Check Report Template

```markdown
## Create Completed and Static Self-Check: <skill-name>

### Files Written
- `<target-dir>/SKILL.md` (X body lines, ~Y estimated tokens)
- <list of remaining created references / scripts / assets files>

### Script Verification
- <actual results, simulations, skipped checks and reasons, or "No script files">

### Static Check Results
- **Counts**: `Blocker: 0` / `Major: 0` / `Minor: 0` / `Info: n`
- **Conclusion**: <status, all remaining findings, any reason for stopping>
```
