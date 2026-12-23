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
    fail(file, '无效 UTF-8');
  }
}

// 资料使用行内相对链接，允许向上引用和文件内锚点。
function reference(dir, target, at) {
  let path;
  try {
    path = decodeURIComponent(target.split('#')[0]);
  } catch {
    fail(at, `链接编码错误 ${target}`);
  }
  if (!path || /^[a-zA-Z][\w+.-]*:|^\/|\\|\0/.test(path)) {
    fail(at, `需要相对资料路径 ${target}`);
  }
  if (!statSync(resolve(dir, path), { throwIfNoEntry: false })?.isFile()) {
    fail(at, `资料文件不存在 ${target}`);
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
    if (!row?.startsWith('|') || !row.endsWith('|')) fail(at(), '需要三列表格');
    const parts = row.slice(1, -1).split('|').map(s => s.trim());
    if (parts.length !== 3) fail(at(), '表格必须为三列');
    return parts;
  }

  if (lines[0] !== '# Tickets Index') fail(at(), '需要 # Tickets Index');
  i++;
  skipBlank();
  if (lines[i]?.startsWith('Spec')) {
    const spec = /^Spec: \[([^\]]+)\]\(/.exec(lines[i]);
    if (!spec) fail(at(), 'Spec 链接格式错误');
    const start = spec[0].length;
    const end = targetEnd(lines[i], start, at());
    if (end !== lines[i].length - 1 || reference(dir, lines[i].slice(start, end), at()) !== spec[1]) {
      fail(at(), 'Spec 链接格式或文件名错误');
    }
    i++;
    skipBlank();
  }
  if (cells().join('|') !== 'id|path|depends_on') fail(at(), '表头应为 id | path | depends_on');
  i++;
  if (!cells().every(s => /^-{3,}$/.test(s))) fail(at(), '表格分隔行错误');
  i++;

  const rows = new Map();
  const paths = new Set();
  let previous = '';
  for (; i < lines.length && lines[i].trim(); i++) {
    const [id, link, deps] = cells();
    if (!idPattern.test(id)) fail(at(), `非法 ID ${id}`);
    if (rows.has(id)) fail(at(), `重复 ID ${id}`);
    if (id < previous) fail(at(), `${id} 未按 ID 升序排列`);
    previous = id;
    const match = /^\[([^\]]+)\]\(([^()]+)\)$/.exec(link);
    if (!match) fail(at(), `票链接格式错误 ${link}`);
    const [, name, target] = match;
    if (paths.has(target)) fail(at(), `重复路径 ${target}`);
    paths.add(target);
    const fileId = ticketPattern.exec(name)?.[1];
    if (!fileId) fail(at(), `文件名或 slug 错误 ${name}`);
    if (target !== './' + name) fail(at(), `票路径必须为 ./${name}，实际为 ${target}`);
    if (fileId !== id) fail(at(), `文件名 ${name} 与 ID ${id} 不符`);
    const parents = deps === '-' ? [] : deps.split(',').map(s => s.trim());
    const seen = new Set();
    for (const parent of parents) {
      if (!idPattern.test(parent)) fail(at(), `非法前置 ID ${parent}`);
      if (seen.has(parent)) fail(at(), `重复前置 ${parent}`);
      if (parent === id) fail(at(), `${id} 自依赖`);
      seen.add(parent);
    }
    rows.set(id, { name, parents });
  }
  skipBlank();
  if (i < lines.length) fail(at(), '表格后存在额外内容');
  if (!rows.size) fail('INDEX.md', '缺少工单行');
  return rows;
}

function checkGraph(rows) {
  const done = new Set();
  const stack = [];
  function visit(id) {
    if (done.has(id)) return;
    if (stack.includes(id)) fail('INDEX.md', `依赖环 ${[...stack.slice(stack.indexOf(id)), id].join(' -> ')}`);
    stack.push(id);
    for (const parent of rows.get(id).parents) {
      if (!rows.has(parent)) fail(id, `缺少前置 ${parent}`);
      visit(parent);
    }
    stack.pop();
    done.add(id);
  }
  for (const id of rows.keys()) visit(id);
}

// 工单使用单行行内代码。保留占位字符，让代码标签仍是非空的链接文本。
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

// 从左括号之后开始，找到与之配对的右括号，允许资料路径包含括号。
function targetEnd(text, start, at) {
  let depth = 1;
  for (let i = start; i < text.length; i++) {
    if (text[i] === '(') depth++;
    if (text[i] === ')' && --depth === 0) return i;
  }
  fail(at, '链接格式错误，缺少右括号');
}

function* linkTargets(text, at, strict) {
  const opening = /\[[^\]]+\]\(|\]\(/g;
  let match;
  while ((match = opening.exec(text))) {
    if (match[0] === '](') {
      if (strict) fail(at, 'References 链接格式错误');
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
  if (lines[0] !== '---' || lines[2] !== '---') fail(name, '票头必须仅含 id 字段');
  if (lines[1] !== 'id: ' + id) fail(name + ':2', `票头应为 id: ${id}`);
  const start = lines.findIndex((s, i) => i >= 3 && s.trim());
  const title = /^# (T-\d{2}):\s+\S/.exec(lines[start]);
  if (title?.[1] !== id) fail(name, `H1 应为 # ${id}: 非空标题`);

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
    if (/^#\s/.test(line)) fail(at, '重复 H1');
    if (/^##\s/.test(line)) {
      if (line === '## What to build' && !section) section = 'build';
      else if (line === '## References' && section === 'build') section = 'refs';
      else if (line === '## Acceptance criteria' && ['build', 'refs'].includes(section)) {
        if (section === 'refs' && !linked) fail(at, 'References 缺少相对链接');
        section = 'criteria';
      } else fail(at, `章节缺失、重复或顺序错误 ${line}`);
      continue;
    }
    if (section === 'build' && line) built = true;
    if (section === 'criteria' && /^- \[[ xX]\]\s+\S/.test(line)) checked = true;
    for (const target of linkTargets(line, at, section === 'refs')) {
      reference(dir, target, at);
      if (section === 'refs') linked = true;
    }
  }
  if (fence) fail(name, '代码块未闭合');
  if (!built) fail(name, '缺少 What to build 正文');
  if (!checked) fail(name, '缺少 Acceptance criteria 或复选项');
}

function validate(dir) {
  const files = new Set(readdirSync(dir));
  const realPaths = new Set();
  const identities = new Set();
  function inspect(name) {
    if (!files.delete(name)) fail(name, '文件不存在或大小写不符');
    const file = join(dir, name);
    const info = lstatSync(file, { bigint: true });
    if (info.isSymbolicLink()) fail(name, '不允许软链接');
    if (!info.isFile()) fail(name, '需要普通文件');
    const real = realpathSync.native(file);
    const key = `${info.dev}:${info.ino}`;
    if (realPaths.has(real) || identities.has(key) || info.nlink > 1n) {
      fail(name, '重复指向或硬链接');
    }
    realPaths.add(real);
    identities.add(key);
  }
  inspect('INDEX.md');
  const rows = parseIndex(dir);
  checkGraph(rows);
  for (const { name } of rows.values()) inspect(name);
  for (const name of files) {
    if (/^T-\d+.*\.md$/i.test(name)) fail(name, '工单未列入 INDEX.md');
  }
  for (const [id, { name }] of rows) checkTicket(dir, name, id);
}

try {
  if (process.argv.length !== 3 || !process.argv[2]) {
    fail('参数错误', 'node validate-index.mjs <tickets目录>');
  }
  validate(process.argv[2]);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
