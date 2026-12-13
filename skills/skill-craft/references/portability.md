# Cross-Platform Compatibility and Host Extensions Quick Reference (Portability)

This is a conditional reference. Load it **only** when the target skill contains or discusses **Host Extensions**.

Names containing `claude` or `anthropic` and comparisons like `reports < 500 words` pass generic checks. Cite a documented restriction for the target host before adding an Info notice. Direct links and TOCs for long references are engineering guidance for discoverability and lookup cost. Optional cross-links and sequential guides can justify exceptions.

## 1. Three Specification Layers Compared

| Aspect | Core **Open Spec** (Sole Normative Baseline) | Claude Code Host Extension | OpenAI Codex Host Extension |
| :--- | :--- | :--- | :--- |
| **Role** | Cross-platform lowest common denominator; works consistently across hosts | Claude Code host-specific frontmatter and runtime enhancements | Codex standalone metadata file decoupling UI and invocation policy |
| **Standard Layout** | `SKILL.md`, `scripts/`, `references/`, `assets/` | `.claude/skills/<name>/` (same internal layout) | `.agents/skills/<name>/`, plus optional `agents/openai.yaml` |
| **Frontmatter Fields** | `name`, `description`, `license`, `compatibility`, `metadata` (string-to-string map, e.g. `{ version: "1" }`), `allowed-tools` (space-delimited string, e.g. `Read Write`) | Adds host-specific fields directly to `SKILL.md` frontmatter | Keeps `SKILL.md` frontmatter minimal; puts host config in `agents/openai.yaml` |
| **Behavior When Unrecognized** | Must be supported by all compliant hosts | Non-Claude Code hosts may silently ignore; strict validators may reject | Non-Codex hosts ignore the `agents/` directory |

## 2. Common Host Extensions

### Claude Code Frontmatter Extension Fields

- `disable-model-invocation`: Blocks implicit model auto-invocation; allows explicit `/skill-name` invocation only.
- `user-invocable`: Controls whether the skill is exposed to the user as a slash command.
- `context` (e.g. `context: fork`): Runs the skill inside an isolated subagent context.
- `argument-hint`: Parameter hint shown during slash-command autocomplete.
- `model` / `agent` / `effort` / `hooks` / `paths` / `shell`: Host runtime controls for model binding, agent type, reasoning effort, hooks, path scoping, or shell selection.

### Claude Code Runtime Body Syntax

- `$ARGUMENTS`, `$0` / `$N`: Invocation argument interpolation.
- `${CLAUDE_SKILL_DIR}`: Absolute path variable for the skill directory.
- Dynamic command injection (inline shell snippets executed in the body to inject context).

### OpenAI Codex Standalone Metadata File

- `agents/openai.yaml`:
  - `interface`: UI display name, short description, icon, and default prompt.
  - `policy.allow_implicit_invocation`: Controls whether implicit model invocation is allowed (`false` enforces explicit-only invocation).
  - `dependencies`: Declares required MCP servers or external tools.
- Body invocation convention: `$skill-name` explicit reference.

## 3. Explicit Invocation Strategies Compared

| Goal | Recommended Expression | Cross-Platform Effect |
| :--- | :--- | :--- |
| **Pure Open Spec (Default Recommendation)** | State in `description` wording: "Use ONLY when the user explicitly invokes `<name>` by name (e.g. `/<name>` or `$<name>`)" and define exclusion boundaries | Zero extension notices across hosts; compatible with multi-host prefixes; relies on model adherence to description |
| **Hard Explicit Block (Claude Code)** | Add `disable-model-invocation: true` | Runtime hard block in Claude Code; reported as `Info` by static check |
| **Hard Explicit Block (Codex)** | Set `policy.allow_implicit_invocation: false` in `agents/openai.yaml` | Runtime hard block in Codex; `agents/` reported as `Info` by static check |

## 4. Review Handling Guidelines

1. **Never classify known Host Extensions as spec violations**: Mark known Claude Code frontmatter extension keys and Codex `agents/openai.yaml` as `Info`, factually explaining how other hosts ignore or handle them; never escalate to `Blocker` or `Major`.
2. **Treat unknown keys as `Major`**: Frontmatter keys that belong neither to the 6 Open Spec standard keys nor to the known Host Extension list are likely typos (e.g. `disable-invocation`, `descriptions`); keep them as `Major`.
3. **Semantically evaluate body coupling to host-specific runtime syntax**: If a general-purpose skill directly depends on `${CLAUDE_SKILL_DIR}` or dynamic command injection in its body without documenting the target host or a portable fallback, report `Minor` (missing documentation) or `Major` (guaranteed failure on other hosts).
4. **Do not proactively suggest adding Host Extensions**: Unless the user explicitly asks to harden host-specific behavior, keep target skills in pure **Open Spec** form; do not proactively recommend adding `disable-model-invocation` or generating `agents/openai.yaml`.
