#!/usr/bin/env node
// antigravity — session-log backend: parse Antigravity (CLI & IDE) transcript .jsonl files.
// Zero dependencies, Node >= 18. Usage overview: run without arguments.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { die, fmtDate, fmtBytes, detectExitCodeError } from './lib/format.mjs';
import { sameFile, runBackend } from './lib/cli.mjs';

const USAGE = `antigravity — session-log backend: Antigravity (CLI & IDE) transcript .jsonl

usage: node antigravity.mjs <command> <file|dir|current> [args] [options]

commands:
  summary              session overview: meta, timeline, counts, tools, tokens
  transcript           readable conversation (USER_INPUT / PLANNER_RESPONSE / tools)
  user                 real human prompts (<USER_REQUEST>) only
  tools                tool calls paired with GENERIC results + error status
  usage                token usage per planner response + totals
  get <ref>            full JSON of one entry; ref = event idx | L<line>
  grep <pattern>       regex search across text/thinking/tools/results

options:
  --thinking           include thinking blocks (transcript, grep)
  --no-tools           hide tool call/result lines (transcript)
  --no-meta            hide harness-injected [meta] blocks (transcript)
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
  current              resolve this session's log:
                       \$ANTIGRAVITY_APP_DATA_DIR/brain/\$ANTIGRAVITY_CONVERSATION_ID/
                       .system_generated/logs/transcript_full.jsonl (fallback:
                       transcript.jsonl; env-less fallback: newest across CLI
                       ~/.gemini/antigravity-cli/brain and IDE
                       ~/.gemini/antigravity/brain); resolution note goes to stderr`;

// ---------- current-session resolution ----------

function brainRoots() {
  const home = process.env.USERPROFILE || process.env.HOME || os.homedir();
  const roots = [];
  if (process.env.ANTIGRAVITY_APP_DATA_DIR) {
    roots.push(path.join(process.env.ANTIGRAVITY_APP_DATA_DIR, 'brain'));
  }
  roots.push(
    path.join(home, '.gemini', 'antigravity-cli', 'brain'),
    path.join(home, '.gemini', 'antigravity', 'brain')
  );
  // Deduplicate normalized paths while preserving priority order.
  const seen = new Set();
  const out = [];
  for (const r of roots) {
    const key = process.platform === 'win32' ? path.resolve(r).toLowerCase() : path.resolve(r);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(r);
    }
  }
  return out;
}

function pickTranscriptInDir(dir) {
  const full = path.join(dir, 'transcript_full.jsonl');
  if (fs.existsSync(full)) return { file: full, fallback: false };
  const compact = path.join(dir, 'transcript.jsonl');
  if (fs.existsSync(compact)) return { file: compact, fallback: true };
  return null;
}

function pickTranscriptForConv(convDir) {
  const logsDir = path.join(convDir, '.system_generated', 'logs');
  return pickTranscriptInDir(logsDir) || pickTranscriptInDir(convDir);
}

function scanAllConversations() {
  const found = [];
  for (const root of brainRoots()) {
    let dirs;
    try {
      dirs = fs.readdirSync(root, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const d of dirs) {
      if (!d.isDirectory()) continue;
      const picked = pickTranscriptForConv(path.join(root, d.name));
      if (!picked) continue;
      try {
        const st = fs.statSync(picked.file);
        found.push({ p: picked.file, mtime: st.mtimeMs, size: st.size, fallback: picked.fallback });
      } catch {}
    }
  }
  found.sort((a, b) => b.mtime - a.mtime);
  return found;
}

function resolveCurrentInfo({ quiet = false } = {}) {
  const id = process.env.ANTIGRAVITY_CONVERSATION_ID;
  const note = (file, via) => {
    if (!quiet) console.error(`current → ${file} (via ${via})`);
    return { file, via };
  };

  if (id) {
    for (const root of brainRoots()) {
      const picked = pickTranscriptForConv(path.join(root, id));
      if (picked) {
        const via = picked.fallback ? 'env id, fallback transcript.jsonl' : 'env id';
        return note(picked.file, via);
      }
    }
  } else {
    const pool = scanAllConversations();
    if (pool.length) {
      const top = pool[0];
      const via = top.fallback
        ? 'heuristic: newest across antigravity brain dirs (fallback transcript.jsonl), no ANTIGRAVITY_CONVERSATION_ID'
        : 'heuristic: newest across antigravity brain dirs, no ANTIGRAVITY_CONVERSATION_ID';
      return note(top.p, via);
    }
  }

  if (!quiet) {
    console.error('error: cannot resolve the current session');
    console.error(
      id
        ? `  ($ANTIGRAVITY_CONVERSATION_ID=${id} has no transcript under ${brainRoots().join(', ')})`
        : `  (no $ANTIGRAVITY_CONVERSATION_ID and no transcripts found under ${brainRoots().join(', ')})`
    );
    const pool = scanAllConversations();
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

function resolveExplicit(locator) {
  try {
    const st = fs.statSync(locator);
    if (st.isDirectory()) {
      const picked = pickTranscriptForConv(locator);
      if (picked) return picked.file;
      die(`no transcript_full.jsonl or transcript.jsonl found in directory ${locator}`);
    }
  } catch {
    // Let loadJsonlEntries report missing file cleanly.
  }
  return locator;
}

function isCurrentSessionFile(file) {
  const info = resolveCurrentInfo({ quiet: true });
  if (!info || info.via.startsWith('heuristic')) return false;
  return sameFile(info.file, file);
}

// ---------- current-invocation boundary ----------

function splitUserInput(content) {
  const raw = String(content ?? '');
  const reqRe = /<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/g;
  const requests = [];
  let match;
  while ((match = reqRe.exec(raw)) !== null) {
    const inner = match[1].trim();
    if (inner) requests.push(inner);
  }
  if (requests.length) {
    const remainder = raw.replace(reqRe, '').trim();
    return {
      userText: requests.join('\n\n'),
      metaText: remainder || null,
    };
  }
  const trimmed = raw.trim();
  if (!trimmed) return { userText: null, metaText: null };
  // If no <USER_REQUEST> tag exists, treat known harness-injected XML blocks as meta.
  if (/^<(?:ADDITIONAL_METADATA|USER_SETTINGS_CHANGE|EPHEMERAL_MESSAGE|SYSTEM_NOTIFICATION|MEMORY|SYSTEM)\b/i.test(trimmed)) {
    return { userText: null, metaText: trimmed };
  }
  return { userText: trimmed, metaText: null };
}

function toolInvokesSkill(e) {
  if (e.type !== 'PLANNER_RESPONSE' || !Array.isArray(e.tool_calls)) return false;
  return e.tool_calls.some((tc) => {
    const cmd = tc?.args?.CommandLine || tc?.args?.command || tc?.args?.cmd;
    return typeof cmd === 'string' && /(?:antigravity|export)\.mjs\b/.test(cmd);
  });
}

function opensUserTurn(e) {
  if (e.parseError || e.type !== 'USER_INPUT') return false;
  const { userText } = splitUserInput(e.content);
  return Boolean(userText);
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

const OK_STATUSES = new Set(['DONE', 'SUCCESS', 'OK', 'COMPLETED']);

function isGenericError(e, text) {
  if (e.is_error === true || e.error) return true;
  if (typeof e.status === 'string' && e.status && !OK_STATUSES.has(e.status.toUpperCase())) {
    return true;
  }
  return detectExitCodeError(text);
}

function buildEvents(entries) {
  const events = [];
  const pendingToolIds = [];

  for (const e of entries) {
    const base = {
      line: e.line,
      ts: e.created_at || e.timestamp,
      sidechain: false,
    };
    if (e.parseError) {
      events.push({ idx: events.length, kind: 'parse-error', error: e.parseError, ...base });
      continue;
    }

    if (e.type === 'USER_INPUT') {
      const { userText, metaText } = splitUserInput(e.content);
      if (userText) {
        events.push({
          idx: events.length,
          kind: 'user',
          text: userText,
          isMeta: false,
          isCommand: false,
          stepIndex: e.step_index,
          ...base,
        });
      }
      if (metaText) {
        events.push({
          idx: events.length,
          kind: 'user',
          text: metaText,
          isMeta: true,
          isCommand: false,
          stepIndex: e.step_index,
          ...base,
        });
      }
    } else if (e.type === 'PLANNER_RESPONSE') {
      const blocks = [];
      if (typeof e.thinking === 'string' && e.thinking.trim()) {
        blocks.push({ type: 'thinking', thinking: e.thinking });
      }
      if (typeof e.content === 'string' && e.content.trim()) {
        blocks.push({ type: 'text', text: e.content });
      }
      if (Array.isArray(e.tool_calls)) {
        e.tool_calls.forEach((tc, k) => {
          const id = `ag-${e.step_index ?? e.line}-${k}`;
          blocks.push({
            type: 'tool_use',
            id,
            name: tc.name || 'tool',
            input: tc.args ?? tc.input ?? {},
          });
          pendingToolIds.push(id);
        });
      }

      const hasUsage =
        typeof e.input_tokens === 'number' ||
        typeof e.cache_read_tokens === 'number' ||
        typeof e.output_tokens === 'number';
      const usage = hasUsage
        ? {
            input_tokens: e.input_tokens || 0,
            cache_read_input_tokens: e.cache_read_tokens || 0,
            cache_creation_input_tokens: e.cache_creation_tokens || 0,
            output_tokens: e.output_tokens || 0,
          }
        : null;

      events.push({
        idx: events.length,
        kind: 'assistant',
        model: e.model,
        blocks,
        usage,
        stepIndex: e.step_index,
        ...base,
      });
    } else if (e.type === 'GENERIC') {
      if (pendingToolIds.length > 0) {
        const toolUseId = pendingToolIds.shift();
        const text = String(e.content ?? e.error ?? '');
        events.push({
          idx: events.length,
          kind: 'tool-result',
          toolUseId,
          isError: isGenericError(e, text),
          text,
          status: e.status,
          stepIndex: e.step_index,
          ...base,
        });
      }
    }
  }

  return events;
}

function conversationIdFromPath(file) {
  const normalized = path.resolve(file).replace(/\\/g, '/');
  const m = normalized.match(/\/brain\/([^/]+)\/\.system_generated\/logs\/[^/]+$/i);
  if (m) return m[1];
  const m2 = normalized.match(/\/brain\/([^/]+)\/transcript(?:_full)?\.jsonl$/i);
  if (m2) return m2[1];
  return null;
}

function extractSummaryMeta({ entries, all, file }) {
  const typeCounts = {};
  for (const e of entries) {
    if (e.parseError) continue;
    const t = e.type || '(none)';
    typeCounts[t] = (typeCounts[t] || 0) + 1;
  }
  const stamps = entries.map((e) => e.created_at || e.timestamp).filter(Boolean);
  const ids = [...new Set(all.map((e) => e.conversation_id || e.session_id).filter(Boolean))];
  if (!ids.length) {
    const fromPath = conversationIdFromPath(file);
    if (fromPath) ids.push(fromPath);
  }
  return {
    entryTypes: typeCounts,
    start: stamps[0] || null,
    end: stamps[stamps.length - 1] || null,
    sessionIds: ids,
    versions: [],
    gitBranches: [],
    cwds: [],
    aiTitle: null,
    compactSummaries: 0,
    continuesFrom: [],
  };
}

runBackend({
  usage: USAGE,
  hideMetaInUser: true,
  resolveCurrent,
  resolveExplicit,
  isCurrentSessionFile,
  findInvocationStartLine,
  buildEvents,
  extractSummaryMeta,
});
