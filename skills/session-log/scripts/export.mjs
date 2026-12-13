#!/usr/bin/env node
// export — dispatcher-level bundle exporter for session-log backends.
// Resolves and reads the target session log once, determines file attribution
// from that single read, and renders all selected views from the same trimmed view.
// Zero dependencies, Node >= 18. Usage overview: run with --help.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { die } from './lib/format.mjs';
import { isMainModule, loadSessionView, renderSessionView } from './lib/cli.mjs';
import { backend as claudeCodeBackend } from './claude-code.mjs';
import { backend as antigravityBackend } from './antigravity.mjs';
import { backend as codexBackend } from './codex.mjs';

// One entry per backend. Bundle orchestration, naming, and shared-read
// rendering live here while each backend keeps its standalone CLI.
const BACKENDS = {
  'claude-code': {
    aliases: ['claude-code', 'claude code', 'claude', 'cc'],
    backend: claudeCodeBackend,
    transcriptOpts: { noTools: true, noMeta: true },
  },
  antigravity: {
    aliases: ['antigravity', 'agy'],
    backend: antigravityBackend,
    transcriptOpts: { noTools: true, noMeta: true },
  },
  codex: {
    aliases: ['codex', 'codex-cli'],
    backend: codexBackend,
    transcriptOpts: { noTools: true, noMeta: true },
  },
};

const VIEWS = ['summary', 'transcript', 'user', 'tools', 'usage'];

const USAGE = `export — write the canonical session-log export bundle

usage: node export.mjs <backend> <locator> [options]

backend     claude-code (aliases: claude, cc)
            antigravity (aliases: agy)
            codex (aliases: codex-cli)
locator     a session log path, or "current" for the invoking session
views       summary, transcript, user, tools, usage

options:
  --out <dir>          target directory (default: <project-root>/session-logs)
  --views <list>       comma-separated subset of views
                       (default: summary,transcript,user,tools,usage)
  --include-current    pass through to every view (include the current
                       invocation when the locator is "current")
  --help               show this help

Writes <out>/<prefix>-<view>.md, creating <out> and overwriting only the
selected views for the same session. <prefix> is the full session ID when
uniquely identified, or a stable hash of the normalized log path when no ID
is present. Logs with multiple ambiguous session IDs are rejected before
writing. Legacy 8-char short-name files are left untouched.
The bundle is regenerable from the source log; the .jsonl stays the record.`;

function parseCli(argv) {
  const flags = {};
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out' || a === '--views') {
      const v = argv[++i];
      if (v === undefined) die(`${a} needs a value`);
      flags[a] = v;
    } else if (a === '--include-current' || a === '--help') {
      flags[a] = true;
    } else if (a.startsWith('--')) {
      die(`unknown option "${a}"`);
    } else {
      pos.push(a);
    }
  }
  return { pos, flags };
}

function backendEntry(name) {
  const lower = String(name || '').toLowerCase();
  for (const [key, entry] of Object.entries(BACKENDS))
    if (entry.aliases.includes(lower)) return { key, ...entry };
  return null;
}

function projectRoot() {
  try {
    const top = execFileSync('git', ['rev-parse', '--show-toplevel'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return top || process.cwd();
  } catch {
    return process.cwd();
  }
}

function normalizeFilePath(file) {
  let resolved = file;
  try { resolved = fs.realpathSync.native(file); } catch {}
  resolved = path.resolve(resolved);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function pathHashKey(file) {
  const norm = normalizeFilePath(file);
  const digest = crypto.createHash('sha256').update(norm, 'utf8').digest('hex').slice(0, 16);
  return `path-${digest}`;
}

function sanitizePrefix(id) {
  const raw = String(id).trim();
  const cleaned = raw.replace(/[^A-Za-z0-9._-]+/g, '_');
  const safe = cleaned === '.' || cleaned === '..' ? cleaned.replace(/\./g, '_') : cleaned;
  if (safe === raw) return raw;
  const digest = crypto.createHash('sha256').update(raw, 'utf8').digest('hex').slice(0, 16);
  return `${safe}-${digest}`;
}

function sessionKeyFromLoaded(backend, loaded) {
  const { raw, entries, all, events } = loaded.view;
  const meta = backend.extractSummaryMeta({ raw, entries, all, events, file: loaded.sessionFile });
  const ids = [...new Set((meta.sessionIds || []).map((s) => String(s).trim()).filter(Boolean))];
  if (ids.length === 1) {
    return sanitizePrefix(ids[0]);
  }
  if (ids.length > 1) {
    die(
      `ambiguous session attribution: log contains ${ids.length} session IDs (${ids.join(', ')}); refusing to export`
    );
  }
  return pathHashKey(loaded.sessionFile);
}

export function runExport(argv = process.argv.slice(2), hooks = {}) {
  const { pos, flags } = parseCli(argv);
  if (flags['--help'] || !pos.length) {
    console.log(USAGE);
    process.exit(flags['--help'] ? 0 : 1);
  }

  const [backendArg, locator, ...extra] = pos;
  if (!backendArg || !locator) die('usage: node export.mjs <backend> <locator> [options]');
  if (extra.length) die(`unexpected argument "${extra[0]}"`);

  const entry = backendEntry(backendArg);
  if (!entry) die(`unknown backend "${backendArg}" — supported: ${Object.keys(BACKENDS).join(', ')}`);

  const views = (flags['--views'] || VIEWS.join(','))
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (!views.length) die('--views is empty');
  for (const v of views) if (!VIEWS.includes(v)) die(`unknown view "${v}" — supported: ${VIEWS.join(', ')}`);

  const outDir = path.resolve(flags['--out'] || path.join(projectRoot(), 'session-logs'));
  const loaded = loadSessionView(entry.backend, locator, {
    includeCurrent: !!flags['--include-current'],
  });
  if (typeof hooks.onAfterLoad === 'function') {
    hooks.onAfterLoad(loaded);
  }

  const key = sessionKeyFromLoaded(entry.backend, loaded);
  const rendered = [];
  for (const view of views) {
    const viewOpts = view === 'transcript' ? entry.transcriptOpts : {};
    const res = renderSessionView(entry.backend, loaded, view, viewOpts);
    if (res.err) process.stderr.write(res.err);
    rendered.push({ view, content: res.out });
  }

  fs.mkdirSync(outDir, { recursive: true });
  const written = [];
  for (const { view, content } of rendered) {
    const file = path.join(outDir, `${key}-${view}.md`);
    fs.writeFileSync(file, content, 'utf8');
    written.push(file);
  }

  if (!hooks.quietStdout) {
    for (const file of written) console.log(file);
  }
  return written;
}

if (isMainModule(import.meta.url)) {
  runExport();
}
