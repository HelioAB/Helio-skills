#!/usr/bin/env node
// codex — session-log backend: parse Codex rollout-*.jsonl single-file session logs.
// Zero dependencies, Node >= 18. Usage overview: run without arguments.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fmtDate, fmtBytes, detectExitCodeError } from './lib/format.mjs';
import { sameFile, runBackend } from './lib/cli.mjs';

const USAGE = `codex — session-log backend: Codex rollout-*.jsonl session logs (single-file)

usage: node codex.mjs <command> <file|current> [args] [options]

commands:
  summary              session overview: meta, forked_from_id, timeline, tools, tokens
  transcript           readable conversation (user / assistant / tool calls)
  user                 real human prompts only (excludes developer & harness injections)
  tools                tool calls paired by call_id + error status
  usage                token usage per assistant turn + totals (token_usage_record)
  get <ref>            full JSON of one entry; ref = event idx | L<line>
  grep <pattern>       regex search across text/thinking/tools/results

options:
  --thinking           include reasoning/thinking summaries (transcript, grep)
  --no-tools           hide tool call/result lines (transcript)
  --no-meta            hide developer & harness-injected [meta] blocks (transcript)
  --include-current    include the current invocation when the target is the
                       current session (by default the trailing turn is cut)
  --only <list>        transcript roles: user,assistant
                       (default user,assistant,compact-summary)
  --full               user: print full prompt text instead of preview
  --max-len <n>        truncate preview strings everywhere (user, tools, transcript);
                       per-view defaults 100/120/240 when unset
  --json               NDJSON output (summary: single JSON object)
  -i                   grep: case-insensitive

locator:
  current              resolve this session's log under
                       \${CODEX_HOME:-~/.codex}/sessions/YYYY/MM/DD/rollout-*.jsonl:
                       \$CODEX_THREAD_ID → rollout-*-<id>.jsonl (fallback: newest
                       non-tui_side_chat log whose session_meta.payload.cwd matches
                       process.cwd()); resolution note goes to stderr`;

// ---------- current-session resolution ----------

function sessionsRoot() {
  const home = process.env.USERPROFILE || process.env.HOME || os.homedir();
  const codexHome = process.env.CODEX_HOME || path.join(home, '.codex');
  return path.join(codexHome, 'sessions');
}

function listRolloutFiles(root) {
  const files = [];
  let years;
  try {
    years = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return files;
  }
  for (const y of years) {
    if (!y.isDirectory()) continue;
    const yDir = path.join(root, y.name);
    let months;
    try { months = fs.readdirSync(yDir, { withFileTypes: true }); } catch { continue; }
    for (const m of months) {
      if (!m.isDirectory()) continue;
      const mDir = path.join(yDir, m.name);
      let days;
      try { days = fs.readdirSync(mDir, { withFileTypes: true }); } catch { continue; }
      for (const d of days) {
        if (!d.isDirectory()) continue;
        const dDir = path.join(mDir, d.name);
        let names;
        try { names = fs.readdirSync(dDir); } catch { continue; }
        for (const f of names) {
          if (!f.startsWith('rollout-') || !f.endsWith('.jsonl')) continue;
          const p = path.join(dDir, f);
          try {
            const st = fs.statSync(p);
            files.push({ p, name: f, mtime: st.mtimeMs, size: st.size });
          } catch {}
        }
      }
    }
  }
  files.sort((a, b) => b.mtime - a.mtime);
  return files;
}

function readSessionMetaHead(file) {
  try {
    const fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(16384);
    const bytes = fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    const chunk = buf.toString('utf8', 0, bytes);
    for (const line of chunk.split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        const obj = JSON.parse(line);
        if (obj.type === 'session_meta' && obj.payload) return obj.payload;
      } catch {}
    }
  } catch {}
  return null;
}

function normalizePath(p) {
  if (!p) return '';
  const resolved = path.resolve(p);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function isSideChatMeta(meta) {
  if (!meta) return false;
  if (meta.source === 'tui_side_chat') return true;
  if (meta.source && typeof meta.source === 'object') {
    if (meta.source.subagent === 'tui_side_chat') return true;
    if (JSON.stringify(meta.source).includes('tui_side_chat')) return true;
  }
  return false;
}

function resolveCurrentInfo({ quiet = false } = {}) {
  const root = sessionsRoot();
  const id = process.env.CODEX_THREAD_ID;
  const note = (file, via) => {
    if (!quiet) console.error(`current → ${file} (via ${via})`);
    return { file, via };
  };
  const pool = listRolloutFiles(root);

  if (id) {
    const suffix = `-${id}.jsonl`;
    const hit = pool.find((f) => f.name.endsWith(suffix) || f.name.includes(id));
    if (hit) return note(hit.p, 'env id');
  } else {
    const targetCwd = normalizePath(process.cwd());
    for (const f of pool) {
      const meta = readSessionMetaHead(f.p);
      if (!meta || isSideChatMeta(meta)) continue;
      if (meta.cwd && normalizePath(meta.cwd) === targetCwd) {
        return note(f.p, 'heuristic: newest matching cwd, no CODEX_THREAD_ID');
      }
    }
  }

  if (!quiet) {
    console.error('error: cannot resolve the current session');
    console.error(
      id
        ? `  ($CODEX_THREAD_ID=${id} has no rollout-*.jsonl under ${root})`
        : `  (no $CODEX_THREAD_ID and no non-tui_side_chat rollout-*.jsonl matching cwd under ${root})`
    );
    if (pool.length) {
      console.error('  candidates (newest first):');
      for (const c of pool.slice(0, 5))
        console.error(`    ${c.p}  ${fmtDate(new Date(c.mtime).toISOString())}  ${fmtBytes(c.size)}`);
    }
  }
  return null;
}

function resolveCurrent() {
  const info = resolveCurrentInfo();
  if (!info) process.exit(1);
  return info.file;
}

function isCurrentSessionFile(file) {
  const info = resolveCurrentInfo({ quiet: true });
  if (!info || info.via.startsWith('heuristic')) return false;
  return sameFile(info.file, file);
}

// ---------- message & injection classification ----------

function extractContentText(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return content == null ? '' : String(content);
  const parts = [];
  for (const item of content) {
    if (typeof item === 'string') parts.push(item);
    else if (item && typeof item.text === 'string') parts.push(item.text);
    else if (item && typeof item.input_text === 'string') parts.push(item.input_text);
    else if (item && typeof item.output_text === 'string') parts.push(item.output_text);
  }
  return parts.join('\n').trim();
}

const HARNESS_PREFIX_RE = /^(?:<environment_context>|<INSTRUCTIONS>|<permissions instructions>|<collaboration_mode>|<skill>|<app-context>|<turn_aborted>|# AGENTS\.md instructions\b)/i;

function isRealHumanMessage(payload, text) {
  if (payload.role !== 'user') return false;
  const kinds = payload.internal_chat_message_metadata_passthrough?.content_item_kinds;
  if (Array.isArray(kinds)) {
    return kinds.includes('user.text');
  }
  const trimmed = String(text ?? '').trimStart();
  if (!trimmed) return false;
  return !HARNESS_PREFIX_RE.test(trimmed);
}

// ---------- current-invocation boundary ----------

function toolInvokesSkill(e) {
  if (e.type !== 'response_item' || !e.payload) return false;
  const p = e.payload;
  if (p.type !== 'function_call' && p.type !== 'custom_tool_call') return false;
  const rawArgs = typeof p.arguments === 'string'
    ? p.arguments
    : typeof p.input === 'string'
      ? p.input
      : JSON.stringify(p.arguments ?? p.input ?? '');
  return /(?:codex|export)\.mjs\b/.test(rawArgs);
}

function opensUserTurn(e) {
  if (e.parseError || e.type !== 'response_item' || !e.payload) return false;
  const p = e.payload;
  if (p.type !== 'message' || p.role !== 'user') return false;
  const text = extractContentText(p.content);
  return Boolean(text) && isRealHumanMessage(p, text);
}

function findInvocationStartLine(entries) {
  let anchor = -1;
  for (let i = entries.length - 1; i >= 0; i--) {
    if (toolInvokesSkill(entries[i])) {
      anchor = i;
      break;
    }
  }
  for (let i = anchor === -1 ? entries.length - 1 : anchor - 1; i >= 0; i--) {
    if (opensUserTurn(entries[i])) return entries[i].line;
  }
  return null;
}

// ---------- parsing & normalization ----------

function parseToolInput(raw) {
  if (raw == null) return {};
  if (typeof raw === 'object') return raw;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return { raw };
    }
  }
  return { raw: String(raw) };
}

function extractReasoningText(payload) {
  if (typeof payload.text === 'string' && payload.text.trim()) return payload.text.trim();
  if (Array.isArray(payload.summary)) {
    const parts = payload.summary
      .map((s) => (typeof s === 'string' ? s : s?.text || ''))
      .filter(Boolean);
    if (parts.length) return parts.join('\n').trim();
  }
  if (typeof payload.summary === 'string' && payload.summary.trim()) return payload.summary.trim();
  return '';
}

function normalizeCodexUsage(u) {
  if (!u || typeof u !== 'object') return null;
  // output_tokens already includes reasoning_output_tokens — do NOT double-count.
  return {
    input_tokens: u.input_tokens || 0,
    cache_read_input_tokens: u.cached_input_tokens || 0,
    cache_creation_input_tokens: u.cache_write_input_tokens || 0,
    output_tokens: u.output_tokens || 0,
  };
}

const OK_STATUSES = new Set(['done', 'success', 'ok', 'completed']);

function isToolOutputError(payload, text) {
  if (payload.is_error === true || payload.error) return true;
  if (typeof payload.status === 'string' && payload.status && !OK_STATUSES.has(payload.status.toLowerCase())) {
    return true;
  }
  return detectExitCodeError(text);
}

function buildEvents(entries) {
  const events = [];
  let currentModel = null;
  let openAssistant = null;
  let lastAssistant = null;

  const ensureAssistant = (e) => {
    if (!openAssistant) {
      openAssistant = {
        idx: events.length,
        kind: 'assistant',
        model: currentModel,
        blocks: [],
        usage: null,
        line: e.line,
        lineLast: e.line,
        ts: e.timestamp,
        sidechain: false,
      };
      events.push(openAssistant);
      lastAssistant = openAssistant;
    } else {
      openAssistant.lineLast = e.line;
      if (!openAssistant.model && currentModel) openAssistant.model = currentModel;
    }
    return openAssistant;
  };

  for (const e of entries) {
    const base = {
      line: e.line,
      ts: e.timestamp,
      sidechain: false,
    };
    if (e.parseError) {
      openAssistant = null;
      events.push({ idx: events.length, kind: 'parse-error', error: e.parseError, ...base });
      continue;
    }

    if (e.type === 'turn_context') {
      const m = e.payload?.model || e.payload?.collaboration_mode?.settings?.model;
      if (m) currentModel = m;
      continue;
    }

    if (e.type === 'token_usage_record') {
      const u = normalizeCodexUsage(e.payload?.usage);
      if (u) {
        if (lastAssistant && !lastAssistant.usage) {
          lastAssistant.usage = u;
        } else if (lastAssistant && lastAssistant.usage) {
          lastAssistant.usage.input_tokens += u.input_tokens;
          lastAssistant.usage.cache_read_input_tokens += u.cache_read_input_tokens;
          lastAssistant.usage.cache_creation_input_tokens += u.cache_creation_input_tokens;
          lastAssistant.usage.output_tokens += u.output_tokens;
        } else {
          const g = ensureAssistant(e);
          g.usage = u;
        }
      }
      openAssistant = null;
      continue;
    }

    if (e.type !== 'response_item' || !e.payload) continue;
    const p = e.payload;

    if (p.type === 'message') {
      const text = extractContentText(p.content);
      if (!text) continue;
      if (p.role === 'assistant') {
        const g = ensureAssistant(e);
        g.blocks.push({ type: 'text', text });
      } else {
        openAssistant = null;
        const human = isRealHumanMessage(p, text);
        events.push({
          idx: events.length,
          kind: 'user',
          text,
          isMeta: !human,
          isCommand: false,
          role: p.role,
          ...base,
        });
      }
    } else if (p.type === 'reasoning') {
      const thinking = extractReasoningText(p);
      if (thinking) {
        const g = ensureAssistant(e);
        g.blocks.push({ type: 'thinking', thinking });
      }
    } else if (p.type === 'function_call' || p.type === 'custom_tool_call') {
      const g = ensureAssistant(e);
      const id = p.call_id || `codex-${e.line}`;
      g.blocks.push({
        type: 'tool_use',
        id,
        name: p.name || 'tool',
        input: parseToolInput(p.arguments ?? p.input),
      });
    } else if (p.type === 'function_call_output' || p.type === 'custom_tool_call_output') {
      openAssistant = null;
      const text = extractContentText(p.output);
      events.push({
        idx: events.length,
        kind: 'tool-result',
        toolUseId: p.call_id,
        isError: isToolOutputError(p, text),
        text,
        ...base,
      });
    }
  }

  return events;
}

function extractSummaryMeta({ entries, all }) {
  const typeCounts = {};
  for (const e of entries) {
    if (e.parseError) continue;
    const t = e.type || '(none)';
    typeCounts[t] = (typeCounts[t] || 0) + 1;
  }
  const stamps = entries.map((e) => e.timestamp).filter(Boolean);
  const metas = all.filter((e) => e.type === 'session_meta' && e.payload).map((e) => e.payload);
  const sessionIds = [...new Set(metas.map((m) => m.id || m.session_id).filter(Boolean))];
  const versions = [...new Set(metas.map((m) => m.cli_version).filter(Boolean))];
  const branches = [...new Set(metas.map((m) => m.git?.branch).filter(Boolean))];
  const cwds = [...new Set(metas.map((m) => m.cwd).filter(Boolean))];
  const forkedFromId =
    metas.map((m) => m.forked_from_id).find(Boolean) ||
    all.map((e) => e.payload?.history_base?.session_id).find(Boolean) ||
    null;

  return {
    entryTypes: typeCounts,
    start: stamps[0] || null,
    end: stamps[stamps.length - 1] || null,
    sessionIds,
    versions,
    gitBranches: branches,
    cwds,
    aiTitle: null,
    forkedFromId,
    compactSummaries: 0,
    continuesFrom: [],
  };
}

runBackend({
  usage: USAGE,
  hideMetaInUser: true,
  resolveCurrent,
  isCurrentSessionFile,
  findInvocationStartLine,
  buildEvents,
  extractSummaryMeta,
});
