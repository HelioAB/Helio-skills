---
name: session-log
description: Parse any coding agent's recorded session log — session overview, readable dialogue, human prompts, tool-call table, token usage, stable five-view export bundle, single-entry JSON, regex search — and let a new session selectively consume an old session's history without importing it wholesale. Use ONLY when the user explicitly invokes session-log by name (e.g. /session-log or $session-log).
---

# session-log

A dispatcher: this file holds no parsing logic. It decides which coding agent's session log is wanted, then drives that agent's backend script in `scripts/`; `scripts/export.mjs` adds bundle orchestration on top of the backend. One backend per agent; today those are `claude-code`, `antigravity`, and `codex`. Adding an agent later = one new script + one new entry under "Backends" — nothing else changes.

## Dispatch

Pick the backend, in this order:

1. The user names the agent — see each backend's aliases.
2. The session log's storage path matches a backend's location pattern.
3. The file head matches a backend's schema (Read the first lines yourself).
4. The locator is `current` (no host named, no path given) — route directly from the active host identity and environment variables:
   - `$ANTIGRAVITY_CONVERSATION_ID` (or running inside Antigravity CLI/IDE) → `antigravity`
   - `$CLAUDE_CODE_SESSION_ID` (or running inside Claude Code) → `claude-code`
   - `$CODEX_THREAD_ID` (or running inside Codex) → `codex`
5. Nothing matches or still ambiguous — ask, and list the supported agents (`claude-code`, `antigravity`, `codex`).

When the user means the session you are currently in, the locator is `current` — no path to find or type.

Parses of the current session exclude the current invocation by default: the trailing user turn being served, from its turn-opening prompt or slash command onward. Earlier turns — including earlier `session-log` invocations — remain. The cut is a suffix trim, so retained `#idx` and `L` references still match the raw log; `--include-current` restores the full log. This applies to every command, including `get` and `grep`. Explicit file paths are trimmed only when backed by an env-var session ID match (env-less heuristics fail open).

One backend and one session log per invocation. Never write anything into an agent's session-store directory. In restricted sandboxes (such as the Antigravity Windows sandbox), reading another session's or another host's session-store directory may hit sandbox permission blocks — ask the user to approve read-only execution outside the sandbox rather than copying or modifying session files.

## Command surface — identical for every backend

`<invocation> <command> <locator> [options]` (zero-dependency Node ≥ 18 unless the entry says otherwise). Seven commands; a command whose data the agent never records prints `not recorded by <agent>` (with `--json`: `null` + `note`) instead of being absent:

- `summary` — one-screen session shape: time range, entry counts, prompts/messages, tool histogram with errors, token totals per model, title (and `forked` parent ID when applicable).
- `transcript` — the conversation: user text verbatim, assistant text verbatim, `→ tool brief-input` / `← result-size | ERROR msg` lines. `--no-tools` for pure dialogue; `--no-meta` hides harness-injected blocks.
- `user` — real human prompts only; harness-generated ones tagged or excluded per backend.
- `tools` — every tool call: event idx, time, name, brief input, result bytes or error text.
- `usage` — per-assistant-message token counts plus totals.
- `get <ref>` — full JSON of one entry. Event idx is the only ref form every backend guarantees.
- `grep <pattern>` — regex across user/assistant text and tool inputs/results, one line per matching event, the match wrapped in `⟦⟧`. `-i` for case-insensitive.

Common options: `--json` (NDJSON per record; `summary` emits one object), `--max-len <n>` (preview truncation across `user`/`tools`/`transcript`; per-view defaults 100/120/240 when unset), `--include-current` (parse the current invocation too; current-session only), `-i`. Event `#idx` is the stable ordinal within that session log; every command shows the same numbering, so an idx seen anywhere works as a `get` ref.

## Backends

### claude-code

- Invocation: `node scripts/claude-code.mjs <command> <locator> [options]`
- Locator: path of one session file, or `current` for the session you are in — resolved from `$CLAUDE_CODE_SESSION_ID` to `${CLAUDE_CONFIG_DIR:-~/.claude}/projects/<munged-cwd>/<id>.jsonl`, with a freshness cross-check against the directory's newest file, an id search across project dirs when that path is missing, and a newest-file heuristic when the env var is absent; the resolution note goes to stderr.
- Stored at `~/.claude/projects/<munged-cwd>/<session-id>.jsonl` (Windows: `%USERPROFILE%\.claude\projects\...`). To find any other session, list that directory yourself (newest first), then confirm with the user.
- Recognized by: the path pattern above, or a file head of JSON lines carrying `"type":"user"|"assistant"|"summary"`, `message.id`, `sessionId`, `cwd`.
- Aliases: `claude code`, `claude-code`, `claude`, `cc`.
- Extras beyond the surface: `--sidechain` (subagent entries, hidden by default), `--thinking`, `--only <roles>`, `--no-meta` (hide harness-injected `[meta]` skill bodies; command entries stay), `--no-cmd` (hide `[cmd]` command entries), `--full`; `get` also accepts `L<line>` and uuid prefix; grep also searches @-mentioned attachment bodies and compact-summary text; result sizes are UTF-8 bytes.
- Format notes: assistant turns arrive as several jsonl lines sharing one `message.id` — merged into one message; every `tool_use` block is paired with its `tool_result`; bookkeeping entries (`mode`, `ai-title`, `file-history-snapshot`, …) are skipped; `type:"summary"` entries (compaction summaries, session-continuation chains) appear as `[compact-summary]` events, and `summary` reports their leaf uuids.

### antigravity

- Invocation: `node scripts/antigravity.mjs <command> <locator> [options]`
- Locator: path of a transcript `.jsonl` file, a conversation directory, or `current` — resolved from `$ANTIGRAVITY_APP_DATA_DIR` and `$ANTIGRAVITY_CONVERSATION_ID` to `<appDataDir>/brain/<id>/.system_generated/logs/transcript_full.jsonl` (falling back to `transcript.jsonl` when missing); when env vars are absent, scans `~/.gemini/antigravity-cli/brain` and `~/.gemini/antigravity/brain` for the newest transcript by mtime; the resolution note goes to stderr. Direct file paths are read as given.
- Stored at `~/.gemini/antigravity-cli/brain/<conversation-id>/.system_generated/logs/transcript_full.jsonl` (CLI) or `~/.gemini/antigravity/brain/<conversation-id>/.system_generated/logs/transcript_full.jsonl` (IDE) — Windows: `%USERPROFILE%\.gemini\antigravity-cli\brain\...` and `%USERPROFILE%\.gemini\antigravity\brain\...`.
- Recognized by: the path patterns above, or a file head of JSON lines carrying `"step_index"`, `"type":"USER_INPUT"|"PLANNER_RESPONSE"|"GENERIC"`, `"created_at"`.
- Aliases: `antigravity`, `agy`.
- Extras beyond the surface: `--thinking`, `--no-tools`, `--no-meta` (hide harness-injected `<ADDITIONAL_METADATA>` / `<USER_SETTINGS_CHANGE>` `[meta]` blocks in `transcript`), `--only <roles>`, `--full`; `get` also accepts `L<line>`.
- Format notes: `USER_INPUT` splits `<USER_REQUEST>` (real human prompt, shown in `user`) from `<ADDITIONAL_METADATA>` / `<USER_SETTINGS_CHANGE>` (tagged `[meta]` in `transcript`, excluded from `user`); `PLANNER_RESPONSE.tool_calls` are paired sequentially with the following `GENERIC` steps, treating non-`DONE` status and non-zero exit codes (`Command exited with code N` / `Process exited with code N`) as errors; tokens aggregate `input_tokens`, `cache_read_tokens`, and `output_tokens` per `model`.
- Sandbox note: read-only; accessing another conversation or another host's logs from a restricted sandbox may require user approval to run outside the sandbox.

### codex

- Invocation: `node scripts/codex.mjs <command> <locator> [options]`
- Locator: path of one `rollout-*.jsonl` file, or `current` — resolved from `$CODEX_THREAD_ID` to `${CODEX_HOME:-~/.codex}/sessions/YYYY/MM/DD/rollout-*-<id>.jsonl`; when `$CODEX_THREAD_ID` is absent, scans recent date directories for the newest non-`tui_side_chat` file whose `session_meta.payload.cwd` matches `process.cwd()`; the resolution note goes to stderr.
- Stored at `${CODEX_HOME:-~/.codex}/sessions/YYYY/MM/DD/rollout-*.jsonl` (Windows: `%USERPROFILE%\.codex\sessions\...`).
- Recognized by: the path pattern above, or a file head of JSON lines carrying `"type":"session_meta"|"turn_context"|"response_item"|"token_usage_record"`.
- Aliases: `codex`, `codex-cli`.
- Extras beyond the surface: `--thinking`, `--no-tools`, `--no-meta` (hide `developer` and harness-injected `[meta]` blocks in `transcript`), `--only <roles>`, `--full`; `get` also accepts `L<line>`.
- Format notes: single-file parse only — forked or side-chat logs with `forked_from_id` are never stitched to parent threads, and `summary` explicitly reports `forked_from_id`. `response_item` is the primary source of truth for dialogue and tool calls (`event_msg.item_completed` is ignored to avoid double-counting); `turn_context` tracks active `model`; real human prompts require `role:"user"` with `"user.text"` in `content_item_kinds` (or non-injection fallback), excluding `developer`, `agents_md.instructions`, `environments.environment_context`, and `skills.selected_skill_instructions` from `user`; `function_call` / `function_call_output` pair by `call_id` with non-zero exit-code error detection; `token_usage_record.payload.usage` maps `cached_input_tokens` → `cache_read`, `cache_write_input_tokens` → `cache_create`, and uses `output_tokens` directly without double-counting `reasoning_output_tokens`.
- Sandbox note: read-only; accessing `~/.codex/sessions` from another host's restricted sandbox may require user approval to run outside the sandbox.

## Evaluation flow — analyzing a recorded session

1. `summary` — how big, how many turns, which tools, what cost.
2. `user` — what the human actually asked, and where they intervened.
3. `transcript --no-tools --no-meta` — the dialogue itself; harness-injected `[meta]` blocks skipped, command entries kept; add `--thinking` if the reasoning matters.
4. `tools` / `usage` — behavioral fingerprint (what it read/wrote/asked) and token spend.
5. `grep <term>` — every place the term surfaced: prompts, attachments, tool I/O.

## Export flow — stable parse files

When the user asks to parse a session and write the result to a directory, run the dispatcher-level exporter once; do not assemble the bundle by hand:

`node scripts/export.mjs <backend> <locator> --out <dir>`

`<backend>` is explicit (`claude-code`, `antigravity`, `codex`, or any of their aliases). It writes the canonical five views — `<uuid8>-summary.md`, `<uuid8>-transcript.md` (dialogue with `--no-tools --no-meta`), `<uuid8>-user.md`, `<uuid8>-tools.md`, `<uuid8>-usage.md` — creating `<dir>` and overwriting same-name files (derivatives are regenerable). `<dir>` defaults to `<project-root>/session-logs/`; project root is the git toplevel of the consuming session's cwd (the cwd itself when not a repo). `--views summary,transcript` narrows the bundle when the user names specific views; `--include-current` passes through to every view.

A current-session export ends at the last turn before the request: the invocation turn is excluded by default (see above), so the files never contain their own production.

## Import flow — continuing an old session in a new one

Never feed a whole session log into context: a session big enough to have been compacted will compact the importer too. Treat the parse as a random-access store and pull layers on demand:

1. Run `summary` and read it — it is small. If it reports compact summaries, `get <idx>` those events early: a compact summary is the densest form of the compacted past.
2. Redirect the slice you need to a file:
   `node scripts/<backend>.mjs transcript --no-tools <session>.jsonl > <target>`
   Default `<target>`: `<project-root>/session-logs/<uuid8>-<view>.md` — project root is the git toplevel of the consuming session's cwd (the cwd itself when not a repo); create the dir if missing. A directory the user names wins for that session only — remembered in conversation, no persisted state. A temp file is fine only for scratch the user will never reference. When you first create `session-logs/`, suggest adding it to .gitignore: derivatives are regenerable from the source log.
3. The consuming session then Reads/Greps that file with offset/limit — only the needed window enters its context. `user`, `tools`, `usage`, `grep` produce the other slices the same way.
4. For stdout, pipe through `tail` / `head` / `wc -l` instead of reading everything.

The session log itself (`.jsonl`) stays the complete record; parsed files are disposable derivatives.
