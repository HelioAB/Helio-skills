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

After explicit invocation, load the [rubric](references/rubric.md) and only the matching workflow.

| Input | Workflow | Before writing |
| --- | --- | --- |
| `review <path>`, check, audit, or a path alone | [Review](references/mode-review.md) | Return a read-only report. In the same session, fix only items the user explicitly adopts and rerun the check. |
| `refine <path>`, refactor or trim | [Refine](references/mode-refine.md) | Capture the baseline and wait for confirmation of a minimal change list with reasons. |
| `create <goal/spec>` or build a skill | [Create](references/mode-create.md) | Wait for confirmation of a structural proposal including the target path. |

Load [portability guidance](references/portability.md) only when a host extension is detected or discussed, such as Claude Code frontmatter extensions or Codex `agents/openai.yaml`. Skip it for ordinary targets.

## Static Check Invocation Contract

When entering a workflow involving an existing skill, **run** the deterministic **Static Check** script `scripts/check_skill.mjs` directly first. Do not manually count lines, eyeball YAML, or traverse broken links by hand, and do not read the script source code just to invoke it:

```bash
node <skill-craft-dir>/scripts/check_skill.mjs <target-skill-dir> --json
```

- Replace `<skill-craft-dir>` with this skill's directory; supports `--json` (for structured aggregation) and `--help` (for full usage).
- Exit code semantics: `0` means no `Blocker` (`Major`/`Minor`/`Info` may still be present); `1` means at least one `Blocker` or invalid arguments/path.
- The checker bundles YAML 1.2 support in `scripts/vendor/yaml.mjs`. Report `frontmatter-incomplete` separately from invalid syntax. List skipped checks and the reason whenever validation stops early. Never claim a pass for unchecked items.
- The script owns objective metrics and mechanical rules; the model focuses on semantic judgment using the script output and the **Rubric**.

## Safe Verification and Retries

- Keep pure Review read-only. Run the bundled checker and inspect target code without executing it, even for `--help`.
- After confirmed Create, Refine or adopted Review fixes, inspect each new or changed script and its dependencies for side effects before running any command. For local transformations, run isolated sample inputs in a temporary directory and check output, help, invalid input and exit codes.
- File edits alone do not authorize publication, notifications or deletion of real data. Prefer a verified dry run, mock service or disposable resource. Check that all effects are isolated. Only perform a real change when existing authorization covers that operation and target.
- If no safe test exists, continue independent checks. Report actual results, simulated coverage, omitted behavior and reasons separately. If an operation may have taken effect, check its state read-only and avoid repeating it while the outcome is uncertain.
- Recheck after an approved correction. Stop retrying when the same finding recurs without new evidence or the next fix exceeds approved scope. Report the reason and remaining findings, including nonblocking ones.
