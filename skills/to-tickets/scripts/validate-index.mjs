import { lstatSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

const idPattern = /^T-(?!00)\d{2}$/;
const ticketPattern = /^(T-(?!00)\d{2})-[a-z]+(?:-[a-z]+)*\.md$/;

function fail(at, message) {
  throw new Error(`${at}: ${message}`);
}

function readLines(file) {
  const bytes = readFileSync(file);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).split(/\r?\n/);
  } catch {
    fail(file, 'Invalid UTF-8');
  }
}

// References use inline relative links and may include parent directories and fragment identifiers.
function reference(dir, target, at) {
  let path;
  try {
    path = decodeURIComponent(target.split('#')[0]);
  } catch {
    fail(at, `Invalid link encoding in ${target}`);
  }
  if (!path || /^[a-zA-Z][\w+.-]*:|^\/|\\|\0/.test(path)) {
    fail(at, `Expected a relative reference path, got ${target}`);
  }
  if (!statSync(resolve(dir, path), { throwIfNoEntry: false })?.isFile()) {
    fail(at, `Referenced file does not exist at ${target}`);
  }
  return basename(path);
}

function parseIndex(dir) {
  const lines = readLines(join(dir, 'INDEX.md'));
  let i = 0;
  const at = () => `INDEX.md:${i + 1}`;
  function skipBlank() {
    while (i < lines.length && !lines[i].trim()) i++;
  }
  function cells() {
    const row = lines[i]?.trim();
    if (!row?.startsWith('|') || !row.endsWith('|')) fail(at(), 'Expected a three-column table');
    const parts = row.slice(1, -1).split('|').map(s => s.trim());
    if (parts.length !== 3) fail(at(), 'Table must have exactly three columns');
    return parts;
  }

  if (lines[0] !== '# Tickets Index') fail(at(), 'Expected # Tickets Index');
  i++;
  skipBlank();
  if (lines[i]?.startsWith('Spec')) {
    const spec = /^Spec: \[([^\]]+)\]\(/.exec(lines[i]);
    if (!spec) fail(at(), 'Invalid Spec link format');
    const start = spec[0].length;
    const end = targetEnd(lines[i], start, at());
    if (end !== lines[i].length - 1 || reference(dir, lines[i].slice(start, end), at()) !== spec[1]) {
      fail(at(), 'Invalid Spec link format or filename');
    }
    i++;
    skipBlank();
  }
  if (cells().join('|') !== 'id|path|depends_on') fail(at(), 'Expected table header id | path | depends_on');
  i++;
  if (!cells().every(s => /^-{3,}$/.test(s))) fail(at(), 'Invalid table separator row');
  i++;

  const rows = new Map();
  const paths = new Set();
  let previous = '';
  for (; i < lines.length && lines[i].trim(); i++) {
    const [id, link, deps] = cells();
    if (!idPattern.test(id)) fail(at(), `Invalid ID ${id}`);
    if (rows.has(id)) fail(at(), `Duplicate ID ${id}`);
    if (id < previous) fail(at(), `${id} is out of ascending ID order`);
    previous = id;
    const match = /^\[([^\]]+)\]\(([^()]+)\)$/.exec(link);
    if (!match) fail(at(), `Invalid Ticket link ${link}`);
    const [, name, target] = match;
    if (paths.has(target)) fail(at(), `Duplicate path ${target}`);
    paths.add(target);
    const fileId = ticketPattern.exec(name)?.[1];
    if (!fileId) fail(at(), `Invalid filename or slug ${name}`);
    if (target !== './' + name) fail(at(), `Expected Ticket path ./${name}, got ${target}`);
    if (fileId !== id) fail(at(), `Filename ${name} does not match ID ${id}`);
    const parents = deps === '-' ? [] : deps.split(',').map(s => s.trim());
    const seen = new Set();
    for (const parent of parents) {
      if (!idPattern.test(parent)) fail(at(), `Invalid prerequisite ID ${parent}`);
      if (seen.has(parent)) fail(at(), `Duplicate prerequisite ${parent}`);
      if (parent === id) fail(at(), `${id} depends on itself`);
      seen.add(parent);
    }
    rows.set(id, { name, parents });
  }
  skipBlank();
  if (i < lines.length) fail(at(), 'Unexpected content after the table');
  if (!rows.size) fail('INDEX.md', 'Expected at least one Ticket row');
  return rows;
}

function checkGraph(rows) {
  const done = new Set();
  const stack = [];
  function visit(id) {
    if (done.has(id)) return;
    if (stack.includes(id)) fail('INDEX.md', `Dependency cycle involving ${[...stack.slice(stack.indexOf(id)), id].join(' -> ')}`);
    stack.push(id);
    for (const parent of rows.get(id).parents) {
      if (!rows.has(parent)) fail(id, `Missing prerequisite ${parent}`);
      visit(parent);
    }
    stack.pop();
    done.add(id);
  }
  for (const id of rows.keys()) visit(id);
}

// Tickets use single-line code spans. Keep a placeholder so code-only link labels remain nonempty.
function visibleProse(line, state) {
  let text = '';
  const tokens = /<!--|(?<!`)(`+)(?!`).*?\1(?!`)/g;
  let pos = 0;
  while (pos < line.length) {
    if (state.comment) {
      const end = line.indexOf('-->', pos);
      if (end < 0) break;
      state.comment = false;
      pos = end + 3;
      continue;
    }
    tokens.lastIndex = pos;
    const token = tokens.exec(line);
    if (!token) return text + line.slice(pos);
    text += line.slice(pos, token.index);
    if (token[1]) text += '…';
    else state.comment = true;
    pos = tokens.lastIndex;
  }
  return text;
}

// Start after the opening parenthesis and find its match, allowing parentheses in reference paths.
function targetEnd(text, start, at) {
  let depth = 1;
  for (let i = start; i < text.length; i++) {
    if (text[i] === '(') depth++;
    if (text[i] === ')' && --depth === 0) return i;
  }
  fail(at, 'Malformed link with no closing parenthesis');
}

function* linkTargets(text, at, strict) {
  const opening = /\[[^\]]+\]\(|\]\(/g;
  let match;
  while ((match = opening.exec(text))) {
    if (match[0] === '](') {
      if (strict) fail(at, 'Invalid link in References');
      continue;
    }
    const start = opening.lastIndex;
    const end = targetEnd(text, start, at);
    yield text.slice(start, end);
    opening.lastIndex = end + 1;
  }
}

function checkTicket(dir, name, id) {
  const lines = readLines(join(dir, name));
  if (lines[0] !== '---' || lines[2] !== '---') fail(name, 'Ticket frontmatter must contain only the id field');
  if (lines[1] !== 'id: ' + id) fail(name + ':2', `Expected Ticket frontmatter to read id: ${id}`);
  const start = lines.findIndex((s, i) => i >= 3 && s.trim());
  const title = /^# (T-\d{2}):\s+\S/.exec(lines[start]);
  if (title?.[1] !== id) fail(name, `Expected # ${id}: followed by a nonempty title`);

  let section;
  let fence;
  const state = { comment: false };
  let built = false;
  let checked = false;
  let linked = false;
  for (let i = start + 1; i < lines.length; i++) {
    const raw = lines[i];
    if (!state.comment && /^(?: {4}| {0,3}\t)/.test(raw)) continue;
    const at = name + ':' + (i + 1);
    const marker = !state.comment && /^(`{3,}|~{3,})/.exec(raw.trim())?.[1];
    if (fence) {
      if (marker?.startsWith(fence) && marker === raw.trim()) fence = undefined;
      continue;
    }
    if (marker) {
      fence = marker;
      continue;
    }
    const line = visibleProse(raw, state).trim();
    if (/^#\s/.test(line)) fail(at, 'Duplicate H1');
    if (/^##\s/.test(line)) {
      if (line === '## What to build' && !section) section = 'build';
      else if (line === '## References' && section === 'build') section = 'refs';
      else if (line === '## Acceptance criteria' && ['build', 'refs'].includes(section)) {
        if (section === 'refs' && !linked) fail(at, 'References must contain a relative link');
        section = 'criteria';
      } else fail(at, `Missing, duplicate or out-of-order section at ${line}`);
      continue;
    }
    if (section === 'build' && line) built = true;
    if (section === 'criteria' && /^- \[[ xX]\]\s+\S/.test(line)) checked = true;
    for (const target of linkTargets(line, at, section === 'refs')) {
      reference(dir, target, at);
      if (section === 'refs') linked = true;
    }
  }
  if (fence) fail(name, 'Unclosed code block');
  if (!built) fail(name, 'Missing content under What to build');
  if (!checked) fail(name, 'Missing Acceptance criteria section or checkbox');
}

function validate(dir) {
  const files = new Set(readdirSync(dir));
  const realPaths = new Set();
  const identities = new Set();
  function inspect(name) {
    if (!files.delete(name)) fail(name, 'File missing or filename case mismatch');
    const file = join(dir, name);
    const info = lstatSync(file, { bigint: true });
    if (info.isSymbolicLink()) fail(name, 'Symbolic links are not allowed');
    if (!info.isFile()) fail(name, 'Expected a regular file');
    const real = realpathSync.native(file);
    const key = `${info.dev}:${info.ino}`;
    if (realPaths.has(real) || identities.has(key) || info.nlink > 1n) {
      fail(name, 'Duplicate file target or hard link');
    }
    realPaths.add(real);
    identities.add(key);
  }
  inspect('INDEX.md');
  const rows = parseIndex(dir);
  checkGraph(rows);
  for (const { name } of rows.values()) inspect(name);
  for (const name of files) {
    if (/^T-\d+.*\.md$/i.test(name)) fail(name, 'Ticket is missing from INDEX.md');
  }
  for (const [id, { name }] of rows) checkTicket(dir, name, id);
}

try {
  if (process.argv.length !== 3 || !process.argv[2]) {
    fail('Invalid arguments', 'node validate-index.mjs <tickets-directory>');
  }
  validate(process.argv[2]);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
