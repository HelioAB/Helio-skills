#!/usr/bin/env node
// claude-code — session-log backend: parse Claude Code conversation-history .jsonl files.
// Zero dependencies, Node >= 18. Usage overview: run without arguments.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fmtDate, fmtBytes } from './lib/format.mjs';
import { sameFile, isMainModule, findLastLine, runBackend } from './lib/cli.mjs';

const USAGE = `claude-code — session-log backend: Claude Code conversation-history .jsonl

usage: node claude-code.mjs <command> <file|current> [args] [options]

commands:
  summary              session overview: meta, timeline, counts, tools, tokens
  transcript           readable conversation (merged turns, [compact-summary] lines)
  user                 real user prompts only (excludes meta and command wrappers)
  tools                tool calls with brief input + result status
  usage                token usage per assistant message + totals
  get <ref>            full JSON of one entry; ref = event idx | L<line> | uuid prefix
  grep <pattern>       regex search across text/thinking/tools/results/attachments

options:
  --sidechain          include isSidechain (subagent) entries; hidden by default
  --thinking           include thinking blocks (transcript, grep)
  --no-tools           hide tool call/result lines (transcript)
  --no-meta            hide harness-injected [meta] skill bodies (transcript)
  --no-cmd             hide harness command entries (transcript)
  --include-current    include the current invocation when the target is the
                       current session (by default the trailing turn is cut)
  --only <list>        transcript roles: user,assistant,attachment,compact-summary
                       (default user,assistant,compact-summary)
  --full               user: print full prompt text instead of preview
  --max-len <n>        text previews: user and tools input 100, tools error 120,
                       transcript tool/error/thinking/compact summary 240
                       (does not limit dialogue, user --full or JSON)
  --json               NDJSON per record (transcript/user/tools/usage/grep);
                       summary: single JSON object (get always outputs one JSON object)
  -i                   grep: case-insensitive

locator:
  current               instead of a file path, resolve this session's log:
                       \$CLAUDE_CODE_SESSION_ID →
                       \${CLAUDE_CONFIG_DIR:-~/.claude}/projects/<munged-cwd>/<id>.jsonl
                       (fallback: id search across project dirs; errors if set
                       but not found). Only when \$CLAUDE_CODE_SESSION_ID is
                       unset does it fall back to the newest file in the
                       project dir (noted on stderr).
                       note: after --resume/--continue, if \$CLAUDE_CODE_SESSION_ID
                       still holds the previous session id, "current" still
                       reads that id; pass the resumed file's explicit path
                       instead (explicit paths are only trimmed when they match
                       the env-id target).`;

// ---------- current-session resolution ----------

// Claude Code stores session transcripts at
//   <root>/projects/<munged-cwd>/<session-id>.jsonl
// where <root> is $CLAUDE_CONFIG_DIR or ~/.claude and <munged-cwd> is the
// session's working directory with every non-alphanumeric char → one "-".

function jsonlFiles(dir) {
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch {
    return [];
  }
  return names
    .filter((f) => f.endsWith('.jsonl'))
    .map((f) => {
      const p = path.join(dir, f);
      try {
        const st = fs.statSync(p);
        return { p, mtime: st.mtimeMs, size: st.size };
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.mtime - a.mtime);
}

function resolveCurrentInfo({ quiet = false } = {}) {
  const home = process.env.USERPROFILE || process.env.HOME || os.homedir();
  const root = path.join(
    process.env.CLAUDE_CONFIG_DIR || path.join(home, '.claude'),
    'projects'
  );
  const munge = (p) => p.replace(/[^A-Za-z0-9]/g, '-');
  const id = process.env.CLAUDE_CODE_SESSION_ID;
  const dirByCwd = path.join(root, munge(process.cwd()));
  const note = (file, via) => {
    if (!quiet) console.error(`current → ${file} (via ${via})`);
    return { file, via };
  };

  if (id) {
    const direct = path.join(dirByCwd, `${id}.jsonl`);
    if (fs.existsSync(direct)) {
      return note(direct, 'env id');
    }
    // Derived path missing (different cwd, >200-char munged name, config dir
    // mismatch): search every project dir for the id's file name.
    const hits = [];
    for (const d of fs.existsSync(root) ? fs.readdirSync(root) : []) {
      const p = path.join(root, d, `${id}.jsonl`);
      if (fs.existsSync(p)) hits.push(p);
    }
    if (hits.length) {
      hits.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
      if (hits.length > 1 && !quiet)
        console.error(`warning: session id matches ${hits.length} files; using the newest`);
      return note(hits[0], 'id search');
    }
  } else {
    const top = jsonlFiles(dirByCwd)[0];
    if (top) return note(top.p, 'heuristic: newest in munged cwd, no CLAUDE_CODE_SESSION_ID');
  }

  if (!quiet) {
    console.error('error: cannot resolve the current session');
    console.error(
      id
        ? `  ($CLAUDE_CODE_SESSION_ID=${id} has no .jsonl under ${root}; session persistence may be disabled)`
        : '  (no $CLAUDE_CODE_SESSION_ID and no .jsonl in the munged-cwd project dir)'
    );
    const pool = jsonlFiles(dirByCwd);
    if (!pool.length && fs.existsSync(root)) {
      for (const d of fs.readdirSync(root))
        for (const f of jsonlFiles(path.join(root, d))) pool.push(f);
      pool.sort((a, b) => b.mtime - a.mtime);
    }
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

// An explicit path counts as the current session only when it matches a
// resolution backed by the session id. The env-less newest-file heuristic is
// too weak to justify trimming, so it fails open: at worst extra content stays.
function isCurrentSessionFile(file) {
  if (!process.env.CLAUDE_CODE_SESSION_ID) return false;
  const info = resolveCurrentInfo({ quiet: true });
  if (!info || info.via.startsWith('heuristic')) return false;
  return sameFile(info.file, file);
}

// ---------- current-turn boundary & prompt classification ----------

// Claude Code command wrappers consist solely of one or more closed XML-like
// wrapper tags with optional whitespace between/around them. Requiring full
// closed-tag coverage avoids misclassifying real prompts that quote or start
// with a tag (e.g. "<command-name>/help</command-name> why does this appear?").
// Indistinguishable boundary: if a human sends literally a bare closed wrapper
// (e.g. "<command-name>/help</command-name>") with no surrounding text, the
// JSONL entry has the same fields and payload as a harness command record.
const COMMAND_WRAPPER_TAG =
  '(?:command-(?:name|message|args)|local-command-(?:caveat|stdout|stderr)|bash-(?:input|stdout|stderr))';
const COMMAND_WRAPPER_RE = new RegExp(
  `^\\s*(?:<(${COMMAND_WRAPPER_TAG})>[\\s\\S]*?<\\/\\1>\\s*)+$`
);

// Command wrappers representing command output or caveats rather than a new
// user-initiated command invocation; they do not open a new Current Turn.
const COMMAND_OUTPUT_TAG =
  '(?:local-command-(?:caveat|stdout|stderr)|bash-(?:stdout|stderr))';
const COMMAND_OUTPUT_RE = new RegExp(
  `^\\s*(?:<(${COMMAND_OUTPUT_TAG})>[\\s\\S]*?<\\/\\1>\\s*)+$`
);

// Standalone <system-reminder> blocks injected by Claude Code (e.g. hook output
// or runtime reminders) even when isMeta is not set on the enclosing user entry.
const HARNESS_INJECTION_RE =
  /^\s*(?:<system-reminder>[\s\S]*?<\/system-reminder>\s*)+$/;

function isCommandWrapper(text) {
  return COMMAND_WRAPPER_RE.test(text);
}

function isCommandOutputWrapper(text) {
  return COMMAND_OUTPUT_RE.test(text);
}

function isHarnessInjectionText(text) {
  return HARNESS_INJECTION_RE.test(text);
}

function opensUserTurnText(text) {
  if (typeof text !== 'string' || !text.trim()) return false;
  if (isHarnessInjectionText(text)) return false;
  if (isCommandOutputWrapper(text)) return false;
  return true;
}

function opensUserTurn(e) {
  if (e.isSidechain || e.parseError || e.type !== 'user' || e.isMeta) return false;
  const c = e.message?.content;
  if (typeof c === 'string') return opensUserTurnText(c);
  if (Array.isArray(c)) return c.some((b) => b.type === 'text' && opensUserTurnText(b.text));
  return false;
}

function findInvocationStartLine(entries) {
  return findLastLine(entries, opensUserTurn);
}

// ---------- parsing & normalization ----------

function mergeBlocks(group, blocks) {
  if (!blocks.length) return;
  if (!group.blocks.length) {
    group.blocks = [...blocks];
    return;
  }
  const sameFirst =
    JSON.stringify(blocks[0]) === JSON.stringify(group.blocks[0]);
  if (sameFirst && blocks.length >= group.blocks.length) group.blocks = blocks;
  else group.blocks.push(...blocks);
}

function resultText(c) {
  if (typeof c === 'string') return c;
  if (Array.isArray(c))
    return c.map((b) => (b.type === 'text' ? b.text : `[${b.type}]`)).join('\n');
  return c == null ? '' : JSON.stringify(c);
}

function buildEvents(entries) {
  const events = [];
  const groups = new Map();
  for (const e of entries) {
    const base = {
      line: e.line,
      ts: e.timestamp,
      uuid: e.uuid,
      sidechain: !!e.isSidechain,
    };
    if (e.parseError) {
      events.push({ idx: events.length, kind: 'parse-error', error: e.parseError, ...base });
      continue;
    }
    if (e.type === 'user') {
      const content = e.message?.content;
      if (typeof content === 'string') {
        events.push({
          idx: events.length,
          kind: 'user',
          text: content,
          isMeta: !!e.isMeta || isHarnessInjectionText(content),
          isCommand: isCommandWrapper(content),
          ...base,
        });
      } else if (Array.isArray(content)) {
        for (const b of content) {
          if (b.type === 'tool_result') {
            events.push({
              idx: events.length,
              kind: 'tool-result',
              toolUseId: b.tool_use_id,
              isError: !!b.is_error,
              text: resultText(b.content),
              ...base,
            });
          } else if (b.type === 'text' && b.text) {
            events.push({
              idx: events.length,
              kind: 'user',
              text: b.text,
              isMeta: !!e.isMeta || isHarnessInjectionText(b.text),
              isCommand: isCommandWrapper(b.text),
              ...base,
            });
          }
        }
      }
    } else if (e.type === 'assistant') {
      const id = e.message?.id || e.uuid;
      let g = groups.get(id);
      if (!g) {
        g = {
          idx: events.length,
          kind: 'assistant',
          model: e.message?.model,
          messageId: id,
          blocks: [],
          usage: null,
          lineLast: e.line,
          ...base,
        };
        groups.set(id, g);
        events.push(g);
      }
      mergeBlocks(g, e.message?.content || []);
      if (e.message?.usage) g.usage = e.message.usage;
      g.lineLast = e.line;
    } else if (e.type === 'attachment') {
      const a = e.attachment || {};
      let body = '';
      if (a.type === 'file' && typeof a.content?.file?.content === 'string')
        body = a.content.file.content.slice(0, 500 * 1024);
      events.push({
        idx: events.length,
        kind: 'attachment',
        sub: a.type,
        name: a.filename || a.hookName || a.toolName || '',
        body,
        ...base,
      });
    } else if (e.type === 'summary') {
      events.push({
        idx: events.length,
        kind: 'compact-summary',
        text: e.summary || '',
        leafUuid: e.leafUuid,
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
  const stamps = entries.filter((e) => e.timestamp).map((e) => e.timestamp);
  const summaries = entries.filter((e) => e.type === 'summary');
  return {
    entryTypes: typeCounts,
    start: stamps[0] || null,
    end: stamps[stamps.length - 1] || null,
    sessionIds: [...new Set(all.map((e) => e.sessionId).filter(Boolean))],
    versions: [...new Set(all.map((e) => e.version).filter(Boolean))],
    gitBranches: [...new Set(all.map((e) => e.gitBranch).filter(Boolean))],
    cwds: [...new Set(all.map((e) => e.cwd).filter(Boolean))],
    aiTitle: [...all.filter((e) => e.type === 'ai-title')].pop()?.aiTitle || null,
    compactSummaries: summaries.length,
    continuesFrom: summaries.map((e) => e.leafUuid).filter(Boolean),
  };
}

export const backend = {
  usage: USAGE,
  resolveCurrent,
  isCurrentSessionFile,
  findInvocationStartLine,
  buildEvents,
  extractSummaryMeta,
};

if (isMainModule(import.meta.url)) {
  runBackend(backend);
}
