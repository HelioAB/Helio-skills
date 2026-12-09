# Per-backend entrypoint scripts sharing a `scripts/lib/` core

As `session-log` expands from `claude-code` to also support `antigravity` and `codex`, each coding agent keeps its own standalone CLI entrypoint (`scripts/<agent>.mjs`) to preserve the `SKILL.md` "one backend per script" invocation contract, while shared CLI parsing, formatting, unified view rendering, and current-turn suffix-trim logic are extracted into `scripts/lib/`.

## Considered Options

- **Standalone copy-per-backend scripts**: zero cross-file coupling and avoids refactoring `claude-code.mjs`, but duplicates formatting and rendering logic across three (and future) backends, creating output drift.
- **Single unified CLI script with internal adapters**: centralizes everything in one file, but breaks the existing `node scripts/<agent>.mjs <command> <locator>` contract documented in `SKILL.md`.
