---
name: skill-craft
description: Create, refine, or run read-only reviews of personal skills against the Agent Skills Open Spec. Use ONLY when the user explicitly invokes skill-craft by name (e.g. /skill-craft or $skill-craft); never auto-invoke from natural language alone or during adjacent workflows. Does not run multi-round requirements interviews (handled by grill-x), general code reviews, or routine document editing.
disable-model-invocation: true
---

# skill-craft

A meta-skill for personal skill development, using the pure **Open Spec** (Agent Skills open specification) as the sole normative baseline to provide high-signal structural validation and semantic guidance.

## Scope Boundaries & Core Constraints

- **Pure Open Spec Baseline**: Always validate and author target skills against the cross-platform **Open Spec**. Never read a host repository's `AGENTS.md` to carve out private directory allowlists, and never emit **Host Extension** metadata by default.
- **No Scope Creep**: Do not run multi-round business requirements interviews (requirements convergence belongs to `grill-x`), do not embed heavyweight automated evaluation pipelines, blind A/B comparisons, or automatic description optimization loops (empirical post-mortems belong to `session-log`), and do not maintain scaffolding init scripts.
- **Unified Path Convention**: Always use forward slashes `/` in all document references and script paths; never use Windows backslashes.

## Mode Routing

Route based on user intent (invocation prefix varies by host, e.g. `/` or `$`), and load only the corresponding single-depth reference documents on demand:

| Input Pattern | Target Mode | Required Reference Docs |
| :--- | :--- | :--- |
| `review <path>` or "review/check/audit `<path>`" | **Review mode** (read-only) | [references/mode-review.md](references/mode-review.md), [references/rubric.md](references/rubric.md) |
| `refine <path> [requirements]` or "refine/refactor/trim `<path>`" | **Refine mode** | [references/mode-refine.md](references/mode-refine.md), [references/rubric.md](references/rubric.md) |
| `create <goal/spec>` or "create/build `<skill>`" | **Create mode** | [references/mode-create.md](references/mode-create.md), [references/rubric.md](references/rubric.md) |
| `<path>` (path only, no explicit action verb) | Default to read-only **Review mode** | Same as Review mode |

### Conditional Loading Rule

- Load [references/portability.md](references/portability.md) **only** when the target skill or current discussion involves **Host Extensions** (Claude Code frontmatter extension fields or OpenAI Codex `agents/openai.yaml`). Otherwise skip it to conserve context budget.

## Static Check Invocation Contract

When entering a workflow involving an existing skill, **run** the deterministic **Static Check** script `scripts/check_skill.mjs` directly first. Do not manually count lines, eyeball YAML, or traverse broken links by hand, and do not read the script source code just to invoke it:

```bash
node <skill-craft-dir>/scripts/check_skill.mjs <target-skill-dir> --json
```

- Replace `<skill-craft-dir>` with this skill's directory; supports `--json` (for structured aggregation) and `--help` (for full usage).
- Exit code semantics: `0` means no `Blocker` (`Major`/`Minor`/`Info` may still be present); `1` means at least one `Blocker` or invalid arguments/path.
- The script owns objective metrics and mechanical rules; the model focuses on semantic judgment using the script output and the **Rubric**.

## Shared Confirmation Gate

Strictly enforce the human confirmation boundary for each mode before writing to disk; never make silent edits or unauthorized writes:

- **Review mode**: Strictly read-only; output only a structured severity-classified diagnostic report. Perform follow-up fixes and re-run the **Static Check** only after the user explicitly names specific items to adopt in the same session.
- **Refine mode**: Present a minimal necessary change list with rationale first; apply edits and run a regression comparison only after user confirmation.
- **Create mode**: Present a concise structural proposal (including an explicit suggested path) first; write to disk and run self-checks only after user confirmation.

## Reference Index & Loading Triggers

- [references/mode-review.md](references/mode-review.md): Read when entering **Review mode** (or the path-only default entry). Covers the read-only review workflow, report template, on-demand trigger examples, and same-session follow-up fix rules.
- [references/mode-refine.md](references/mode-refine.md): Read when entering **Refine mode**. Covers baseline **Static Check**, targeted root-cause diagnosis, minimal change list **Confirmation Gate**, controlled execution, and regression comparison template.
- [references/mode-create.md](references/mode-create.md): Read when entering **Create mode**. Covers the three-tier handoff guardrail with `grill-x`, concise structural proposal **Confirmation Gate**, on-demand trigger examples, pure **Open Spec** authoring, and static self-checks.
- [references/rubric.md](references/rubric.md): Read when performing review or design quality judgments. Defines the 8 orthogonal dimensions, the boundary between **Static Check** and semantic review, the four-tier **Severity** levels, payoff thresholds, and restraint principles.
- [references/portability.md](references/portability.md): Read on demand only when Claude Code / OpenAI Codex **Host Extensions** are detected or discussed. Provides cross-platform compatibility guidance.
