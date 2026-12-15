---
name: skill-craft
description: Create, refine, or review Agent Skills. Use ONLY when the user explicitly invokes skill-craft by name (e.g. /skill-craft or $skill-craft).
disable-model-invocation: true
---

# skill-craft

Teach the method and the user's boundaries, leaving routine judgment to the model unless a concrete risk or contract requires precision.

Use the Agent Skills Open Spec as the sole normative baseline. Never use repository conventions or AGENTS.md to exempt findings. Preserve intentional host extensions and add them only on explicit request. Keep multi-round requirements interviews and session retrospectives out of scope. Keep evaluation lightweight, without automated A/B or trigger tuning.

## Routing

Read the [rubric](references/rubric.md) and only the selected workflow.

- [Review](references/mode-review.md) for review, check, audit or a path alone.
- [Refine](references/mode-refine.md) for improving, refactoring or trimming an existing skill.
- [Create](references/mode-create.md) for building a new skill from a goal or spec.

Read [portability](references/portability.md) only when host extensions are detected or discussed. Keep human reports proportional to the task. Preserve machine-readable contracts and required target formats.

## Static checks

For existing targets, first run the bundled checker `scripts/check_skill.mjs` directly (includes `scripts/vendor/yaml.mjs`). Capture JSON metrics, counts and findings as the baseline, then read the full target SKILL.md and follow relevant references and code. Leave mechanical checks to the script.

```sh
node <skill-craft-dir>/scripts/check_skill.mjs <target-skill-dir> --json
```

Exit 0 means no Blocker. Retain all nonblocking findings. Exit 1 means a Blocker or argument/path error. Distinguish `frontmatter-incomplete` from invalid YAML. Report skipped checks, why and how to complete them. Continue independent checks and never pass unchecked items.

## Verification and retries

During Review, inspect target scripts without running them, even for `--help`. After authorized writes in any mode, rerun the checker on the result and compare with any baseline.

Inspect new or changed scripts and dependencies for side effects before execution. Test local transformations with isolated temporary samples, checking output, help, invalid input and exit codes. For external effects use verified dry runs, mocks or disposable resources. Real changes such as publication, notifications or data deletion need authorization covering the operation and target. If an effect is uncertain, inspect state read-only before considering a retry and never repeat while uncertain.

Correct only within approved scope and recheck. Stop if the same finding recurs without new evidence or further work exceeds approval. Report remaining findings and reasons for stopping. Separate actual results, simulations and untested behavior with reasons.
