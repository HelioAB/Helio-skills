---
name: session-log
description: Parse, search, and export recorded Claude Code, Codex, or Antigravity sessions, or selectively recover context from a previous session. Use ONLY when the user explicitly invokes session-log by name (e.g. /session-log or $session-log).
---

# session-log

A read-only dispatcher for three coding-agent session logs: `claude-code`, `antigravity`, and `codex`. Pick the backend below, then run its standalone script in `scripts/` (zero-dependency Node >= 18) or `scripts/export.mjs` for export bundles.

## Dispatch

Pick the backend, in this order:

1. The user names the agent — match backend aliases below.
2. The log's storage path matches a backend's location pattern.
3. The file head matches a backend's schema (Read the first few lines).
4. The locator is `current` (no host named, no path given) — route from the active host environment:
   - `$CLAUDE_CODE_SESSION_ID` (or running inside Claude Code) → `claude-code`
   - `$ANTIGRAVITY_CONVERSATION_ID` (or running inside Antigravity CLI/IDE) → `antigravity`
   - `$CODEX_THREAD_ID` (or running inside Codex) → `codex`
5. Nothing matches or an unsupported host is named — tell the user the supported backends are `claude-code`, `antigravity`, and `codex`, and ask which to use.

## Current-Session Locator, Trimming & Boundaries

- Use `current` as `<locator>` when referring to the active session. Resolution details, heuristic notes, warnings, and trim notices are written to `stderr`.
- **Current-Turn Suffix Trim**: When reading the current session, all commands (including `get`, `grep`, and `export.mjs`) exclude the **Current Turn** by default — starting from the last real user request to the end of the log. Harness injections, tool results, and sidechain entries do not open a main turn, and whether the current turn's tool call has been written yet does not shift the boundary. If no real user request exists, the full log is kept. Retained `#idx` and `L<line>` references stay unchanged. Pass `--include-current` to include the full log (other filters still apply).
- **Explicit file paths**: Trimmed only when the file matches an env-ID-backed current session target. Paths resolved only via env-less heuristics or not matching the env ID are not trimmed.
- **Read-only boundary**: Never write into any agent's session-store directory. In restricted sandboxes, reading another session or host's log directory may hit permission blocks — ask the user to approve read-only execution outside the sandbox rather than copying or modifying log files.

## Command Surface — Identical Across Backends

Keep the working directory in the user's project for `current` lookup and default export placement. Replace `<skill-dir>` with the absolute directory containing this `SKILL.md` (keep the quotes so paths with spaces work), and `<script>` with the backend script filename from `## Backends`:

`node "<skill-dir>/scripts/<script>" <command> <locator> [args] [options]`

- `summary` — session overview: file stats, session ID (and `forked` parent ID for Codex forks), time range, entry/turn counts, tool histogram with errors, token totals per model, title/compact summaries.
- `transcript` — readable dialogue (`user`, `assistant`, `→ tool` / `← result`). Use `--no-tools` for dialogue only and `--no-meta` to hide harness-injected blocks.
- `user` — real human prompts only, excluding meta and command wrappers (`--full` prints full text instead of previews).
- `tools` — paired tool calls with event idx, time, name, brief input, and result bytes or error.
- `usage` — per-assistant-message token counts plus totals.
- `get <ref>` — single JSON object for one entry (`<ref>` is event `#idx` everywhere; `L<line>` is also supported, and `claude-code` also accepts uuid prefixes).
- `grep <pattern>` — regex search across dialogue and tool I/O, one line per matching event (`⟦match⟧`). `-i` for case-insensitive.

Common options:

- `--json` — **NDJSON** (one JSON object per visible record on `stdout`, no decorative separators or hidden-count footers; empty result prints nothing) for `transcript`, `user`, `tools`, `usage`, and `grep`. For `transcript --json`, all transcript filters (`--only`, `--sidechain`, `--no-meta`, `--no-cmd`, `--no-tools`, `--thinking`) apply; `--no-tools` hides both tool calls and results while keeping dialogue text in the same event. `summary --json` outputs a **single JSON object**; `get` always outputs a **single JSON object**.
- `--max-len <n>` — text preview limits default to 100 for `user` and `tools` input, 120 for `tools` errors, and 240 for `transcript` tool inputs, errors, thinking and compact summaries. This flag does not limit dialogue, `user --full` or JSON output.
- `--include-current` — disable default Current-Turn Suffix Trim for the current session.
- `--thinking`, `--no-tools`, `--no-meta`, `--only <roles>`, `--full`, `-i`.

Event `#idx` is stable within a session log across all commands (filtering never renumbers events), so any `#idx` can be passed to `get <idx>`.

## Backends

### claude-code

- **Script**: `claude-code.mjs`
- **Aliases**: `claude-code`, `claude code`, `claude`, `cc`
- **Storage**: `${CLAUDE_CONFIG_DIR:-~/.claude}/projects/<munged-cwd>/<session-id>.jsonl` (Windows: `%USERPROFILE%\.claude\projects\...`)
- **Recognized by**: path pattern above, or JSONL head with `"type":"user"|"assistant"|"summary"`, `message.id`, `sessionId`, `cwd`.
- **`current` locator**: Exact match on `$CLAUDE_CODE_SESSION_ID` first (project dir, then search across project dirs). If `$CLAUDE_CODE_SESSION_ID` is set but no matching file exists, exits nonzero without switching to another session. Only when `$CLAUDE_CODE_SESSION_ID` is unset does it fall back to the newest `.jsonl` in the munged-cwd project dir (noted on `stderr`).
- **`--resume` / `--continue` limitation**: After resuming session B, if `$CLAUDE_CODE_SESSION_ID` still holds session A's ID, `current` still reads A. Pass B's explicit file path instead; it will not be trimmed (includes B's trailing turn).
- **Extras**: `--sidechain` (include subagent entries, hidden by default), `--no-cmd` (hide `[cmd]` slash-command entries), `get` also accepts `L<line>` and uuid prefix.

### antigravity

- **Script**: `antigravity.mjs`
- **Aliases**: `antigravity`, `agy`
- **Storage**: `~/.gemini/antigravity-cli/brain/<conversation-id>/.system_generated/logs/transcript_full.jsonl` (CLI) or `~/.gemini/antigravity/brain/<conversation-id>/.system_generated/logs/transcript_full.jsonl` (IDE) (Windows: `%USERPROFILE%\.gemini\...`). Accepts a transcript file or a conversation directory as `<locator>`.
- **Recognized by**: path pattern above, or JSONL head with `"step_index"`, `"type":"USER_INPUT"|"PLANNER_RESPONSE"|"GENERIC"`, `"created_at"`.
- **`current` locator**: Resolves `$ANTIGRAVITY_APP_DATA_DIR/brain/$ANTIGRAVITY_CONVERSATION_ID/.../transcript_full.jsonl` (falling back to `transcript.jsonl`). When env vars are absent, picks the newest transcript across CLI and IDE brain dirs (noted on `stderr`).
- **Extras**: `get` also accepts `L<line>`.

### codex

- **Script**: `codex.mjs`
- **Aliases**: `codex`, `codex-cli`
- **Storage**: `${CODEX_HOME:-~/.codex}/sessions/YYYY/MM/DD/rollout-*.jsonl` (Windows: `%USERPROFILE%\.codex\sessions\...`)
- **Recognized by**: path pattern above, or JSONL head with `"type":"session_meta"|"turn_context"|"response_item"|"token_usage_record"`.
- **`current` locator**: Matches `$CODEX_THREAD_ID` to `rollout-*-<id>.jsonl`. When unset, picks the newest non-`tui_side_chat` rollout whose `cwd` matches `process.cwd()` (noted on `stderr`).
- **Extras**: Single-file parse only (forked logs report `forked_from_id` in `summary` without stitching parent threads); `get` also accepts `L<line>`.

## Evaluation Flow — Analyzing a Recorded Session

1. `summary` — size, turns, tools, errors, token spend.
2. `user` — real human prompts and interventions.
3. `transcript --no-tools --no-meta` — readable dialogue (add `--thinking` if reasoning matters).
4. `tools` / `usage` — tool behavior and per-turn token usage.
5. `grep <pattern>` — pinpoint every mention across prompts, replies, and tool I/O, then `get <idx>` for full detail.

## Export Flow — Single-Read Export Bundle

Run the exporter once from the user's project directory instead of assembling views manually. Unlike per-backend query commands (`<script> <command> <locator> [args] [options]`), `export.mjs` takes `<backend> <locator>` with no `<command>`:

`node "<skill-dir>/scripts/export.mjs" <backend> <locator> [--out <dir>] [--views summary,transcript,user,tools,usage] [--include-current]`

- `<backend>` is explicit (`claude-code`, `antigravity`, `codex`, or any alias).
- **Single-read guarantee**: Resolves `<locator>`, reads the source `.jsonl`, determines file attribution, and computes the trim boundary **once** per invocation; all selected views render from that same snapshot.
- **Output layout**: Defaults to `<project-root>/session-logs/` (git toplevel of cwd, or cwd when not a repo). Writes flat `<prefix>-<view>.md` files (`transcript` uses `--no-tools --no-meta`).
- **File `<prefix>`**:
  - Unique session ID → full session ID (`<session-id>-<view>.md`).
  - No session ID → stable hash of the normalized log path (`path-<hash>-<view>.md`); unchanged when appending or using equivalent paths, changes if the log file is moved.
  - Multiple ambiguous session IDs → rejected before writing with nonzero exit and explanation on `stderr`, leaving existing files untouched.
- **Updates & legacy files**: Reruns overwrite only the selected views for that session; other sessions, unselected views, and pre-existing 8-character short-name files are left untouched.
- **Streams**: `stdout` lists written file paths (one per line); `stderr` keeps locator, heuristic, and trim diagnostics even on success.

## Import Flow — Selectively Recovering an Old Session

Never dump a full session log into context. Pull only what you need (no Unix-only tools required — use the equivalent tools available in your shell):

1. Run `summary` on the old log (small). If it reports compact summaries, run `transcript <locator> --only compact-summary --json` to find their event indices.
2. Export needed views (or a subset with `--views`) to `<project-root>/session-logs/`:
   `node "<skill-dir>/scripts/export.mjs" <backend> <old-session>.jsonl --views summary,transcript,user`
   (When first creating `session-logs/`, suggest adding it to `.gitignore` — derivatives are regenerable.)
3. Read/Grep only the needed windows from `<prefix>-<view>.md`, or run `grep <pattern>` to locate relevant events.
4. For `stdout` queries (such as `transcript --json` or `user --json`, where diagnostics go to `stderr` and do not enter `stdout` pipes or counts), distinguish three selective-recovery operations using your shell's native tools:
   - **Slice leading or trailing output** (keep only the first/last `N` records): POSIX Shell `head -n <N>` / `tail -n <N>`, PowerShell `Select-Object -First <N>` / `Select-Object -Last <N>`, or an equivalent tool in your environment.
   - **Count output lines** (measure `stdout` record volume before reading): POSIX Shell `wc -l`, PowerShell `(Measure-Object -Line).Lines`, or an equivalent tool.
   - **Fetch full entries by original event `#idx`**: take `idx` from the sliced or matched records and run `get <locator> <idx>` to pull only those specific entries into context.

The source `.jsonl` remains the single source of truth; exported `.md` files are disposable derivatives.
