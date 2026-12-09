// cli.mjs — shared CLI parsing, JSONL loading, current-turn suffix trim,
// and backend runner for session-log backends. Zero dependencies, Node >= 18.

import fs from 'node:fs';
import path from 'node:path';
import { die } from './format.mjs';
import {
  cmdSummary,
  cmdTranscript,
  cmdUser,
  cmdTools,
  cmdUsage,
  cmdGet,
  cmdGrep,
} from './render.mjs';

export const COMMANDS = ['summary', 'transcript', 'user', 'tools', 'usage', 'get', 'grep'];

export function parseCli(argv) {
  const flags = {};
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--max-len' || a === '--only') flags[a] = argv[++i];
    else if (a.startsWith('--') || a === '-i') flags[a] = true;
    else pos.push(a);
  }
  return {
    pos,
    maxLen: flags['--max-len'] !== undefined ? Number(flags['--max-len']) : undefined,
    only: flags['--only'],
    sidechain: !!flags['--sidechain'],
    thinking: !!flags['--thinking'],
    noTools: !!flags['--no-tools'],
    noMeta: !!flags['--no-meta'],
    noCmd: !!flags['--no-cmd'],
    includeCurrent: !!flags['--include-current'],
    full: !!flags['--full'],
    json: !!flags['--json'],
    i: !!flags['-i'],
    help: !!flags['--help'],
  };
}

export function sameFile(a, b) {
  let ra = a;
  let rb = b;
  try { ra = fs.realpathSync.native(a); } catch {}
  try { rb = fs.realpathSync.native(b); } catch {}
  ra = path.resolve(ra);
  rb = path.resolve(rb);
  return process.platform === 'win32' ? ra.toLowerCase() === rb.toLowerCase() : ra === rb;
}

export function loadJsonlEntries(file) {
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (e) {
    die(`cannot read ${file}: ${e.message}`);
  }
  const entries = [];
  raw.split(/\r?\n/).forEach((l, i) => {
    if (!l.trim()) return;
    try {
      entries.push({ line: i + 1, ...JSON.parse(l) });
    } catch (e) {
      entries.push({ line: i + 1, parseError: e.message });
    }
  });
  return { raw, entries };
}

// Current-Turn Suffix Trim: parsing the current session excludes the ongoing
// invocation by default via a suffix cut at the invocation's opening user
// entry, preserving every retained event idx and line reference.
export function loadView(file, opts, findInvocationStartLine) {
  const { raw, entries: all } = loadJsonlEntries(file);
  let entries = all;
  if (opts.treatAsCurrent && !opts.includeCurrent && findInvocationStartLine) {
    const cutLine = findInvocationStartLine(all);
    if (cutLine != null) {
      const at = all.findIndex((e) => e.line >= cutLine);
      entries = at < 0 ? all : all.slice(0, at);
      console.error(`current invocation excluded from L${cutLine} — pass --include-current to include it`);
    }
  }
  return { raw, entries, all, rawLineCount: all.length };
}

export function runBackend(backend, argv = process.argv.slice(2)) {
  const { pos, ...opts } = parseCli(argv);
  const [cmd, locator] = pos;

  if (!cmd || cmd === 'help' || opts.help) {
    console.log(backend.usage);
    process.exit(cmd ? 0 : 1);
  }
  if (!locator) die('missing <file> — see "help"');
  if (!COMMANDS.includes(cmd)) die(`unknown command "${cmd}" — see "help"`);

  let sessionFile;
  let treatAsCurrent;
  if (locator === 'current') {
    sessionFile = backend.resolveCurrent();
    treatAsCurrent = true;
  } else {
    sessionFile = backend.resolveExplicit ? backend.resolveExplicit(locator) : locator;
    treatAsCurrent = backend.isCurrentSessionFile ? backend.isCurrentSessionFile(sessionFile) : false;
  }
  opts.treatAsCurrent = treatAsCurrent;
  opts.hideMetaInUser = !!backend.hideMetaInUser;

  const view = loadView(sessionFile, opts, backend.findInvocationStartLine);
  view.events = backend.buildEvents(view.entries, { file: sessionFile, all: view.all });

  switch (cmd) {
    case 'summary':
      cmdSummary(view, sessionFile, opts, backend.extractSummaryMeta);
      break;
    case 'transcript':
      cmdTranscript(view, opts);
      break;
    case 'user':
      cmdUser(view, opts);
      break;
    case 'tools':
      cmdTools(view, opts);
      break;
    case 'usage':
      cmdUsage(view, opts);
      break;
    case 'get': {
      const ref = pos[2];
      if (!ref) die('get needs a ref: event idx | L<line> | uuid prefix');
      cmdGet(view, ref, opts);
      break;
    }
    case 'grep': {
      const pattern = pos.slice(2).join(' ');
      if (!pattern) die('grep needs a pattern');
      cmdGrep(view, pattern, opts);
      break;
    }
  }
}
