#!/usr/bin/env node
// link-spec — mount a single spec from the meta/specs orphan branch into a worktree as .spec/.
// Windows: directory junction; POSIX: symlink. Never deletes a real directory.
// Zero dependencies, Node >= 18.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SPECS_BRANCH = 'meta/specs';
const MOUNT_NAME = '.spec';

const USAGE = `link-spec — mount a single spec from the ${SPECS_BRANCH} orphan branch as ${MOUNT_NAME}/

usage:
  node scripts/link-spec.mjs list
  node scripts/link-spec.mjs status [--worktree <dir>]
  node scripts/link-spec.mjs use <spec-id> [--worktree <dir>]
  node scripts/link-spec.mjs init <spec-id> [--worktree <dir>]
  node scripts/link-spec.mjs remove [--worktree <dir>]
  node scripts/link-spec.mjs check [--worktree <dir>] [--strict]
  node scripts/link-spec.mjs install-hook [--force]

commands:
  list              list all specs in the ${SPECS_BRANCH} store worktree
  status            show current worktree's ${MOUNT_NAME} link, sync state, and index snippets
  use <spec-id>     mount <store>/<spec-id> -> <worktree>/${MOUNT_NAME}
  init <spec-id>    scaffold <store>/<spec-id>/spec.md and mount it as <worktree>/${MOUNT_NAME}
  remove            delete only the ${MOUNT_NAME} link itself (idempotent)
  check             check if mounted spec has uncommitted or unpushed changes (used by pre-push)
  install-hook      install .githooks/pre-push into <git-common-dir>/hooks/pre-push

options:
  --worktree <dir>  target code worktree (default: current git worktree top-level)
  --strict          with "check", exit 1 when warnings are found
  --force           with "install-hook", overwrite an existing non-managed pre-push hook

Run "remove" before "git worktree remove": on Windows, recursive deletion can
follow a junction into the ${SPECS_BRANCH} store.`;

function die(msg) {
  console.error(`error: ${msg}`);
  process.exit(1);
}

function git(args, cwd = HERE, allowFail = false) {
  const r = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8' });
  if (r.error) {
    if (allowFail) return { ok: false, stdout: '', stderr: r.error.message, status: -1 };
    die(`git ${args.join(' ')} failed: ${r.error.message}`);
  }
  if (r.status !== 0) {
    if (allowFail) return { ok: false, stdout: r.stdout || '', stderr: r.stderr || '', status: r.status };
    die(`git ${args.join(' ')} failed: ${(r.stderr || '').trim() || `exit ${r.status}`}`);
  }
  return { ok: true, stdout: r.stdout || '', stderr: r.stderr || '', status: 0 };
}

function parseArgs(argv) {
  const pos = [];
  let worktree = null;
  let strict = false;
  let force = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') return { help: true, pos, worktree, strict, force };
    if (a === '--worktree') {
      worktree = argv[++i];
      if (!worktree) die('--worktree needs a value');
    } else if (a === '--strict') {
      strict = true;
    } else if (a === '--force') {
      force = true;
    } else if (a.startsWith('--')) {
      die(`unknown option "${a}"`);
    } else {
      pos.push(a);
    }
  }
  return { help: false, pos, worktree, strict, force };
}

function listWorktrees() {
  const out = git(['worktree', 'list', '--porcelain'], HERE).stdout;
  const items = [];
  let cur = null;
  for (const line of out.split(/\r?\n/)) {
    if (line.startsWith('worktree ')) {
      if (cur) items.push(cur);
      cur = { path: path.resolve(line.slice('worktree '.length)), branch: null };
    } else if (line.startsWith('branch ') && cur) {
      cur.branch = line.slice('branch '.length);
    }
  }
  if (cur) items.push(cur);
  return items;
}

function findSpecsStore() {
  const wts = listWorktrees();
  const found = wts.find((w) => w.branch === `refs/heads/${SPECS_BRANCH}`);
  if (found) return found.path;

  const hasLocal = git(['show-ref', '--verify', '--quiet', `refs/heads/${SPECS_BRANCH}`], HERE, true).ok;
  const hasRemote = git(['show-ref', '--verify', '--quiet', `refs/remotes/origin/${SPECS_BRANCH}`], HERE, true).ok;
  const hint =
    hasLocal || hasRemote
      ? `git worktree add .worktree/_specs ${SPECS_BRANCH}`
      : `git worktree add --orphan -b ${SPECS_BRANCH} .worktree/_specs`;
  die(`no worktree found for branch "${SPECS_BRANCH}". Create one first:\n  ${hint}`);
}

function resolveTargetWorktree(worktreeArg) {
  const start = worktreeArg ? path.resolve(worktreeArg) : process.cwd();
  if (!fs.existsSync(start)) die(`worktree path does not exist: ${start}`);
  const r = git(['rev-parse', '--show-toplevel'], start, true);
  if (!r.ok) die(`not inside a git worktree: ${start}`);
  return path.resolve(r.stdout.trim());
}

function cleanLinkTarget(target, linkPath) {
  let t = target;
  if (process.platform === 'win32' && t.startsWith('\\\\?\\')) t = t.slice(4);
  return path.isAbsolute(t) ? path.resolve(t) : path.resolve(path.dirname(linkPath), t);
}

function samePath(a, b) {
  const na = path.resolve(a);
  const nb = path.resolve(b);
  return process.platform === 'win32' ? na.toLowerCase() === nb.toLowerCase() : na === nb;
}

function removeLink(linkPath) {
  try {
    fs.unlinkSync(linkPath);
  } catch (e) {
    if (e.code === 'EPERM' || e.code === 'EISDIR' || e.code === 'EACCES') {
      fs.rmdirSync(linkPath);
    } else {
      throw e;
    }
  }
}

function checkSpecIdForUse(specId) {
  if (!specId || specId === '.' || specId === '..' || /[\\/]/.test(specId)) {
    die(`invalid spec id "${specId}"`);
  }
}

function checkSpecIdForInit(specId) {
  if (!/^\d{8}-(?:feat|fix|refactor|chore)-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(specId)) {
    die(`invalid spec id "${specId}" — expected YYYYMMDD-<feat|fix|refactor|chore>-<kebab-slug>`);
  }
}

function readFrontmatter(specDir) {
  const specFile = path.join(specDir, 'spec.md');
  if (!fs.existsSync(specFile)) return {};
  const text = fs.readFileSync(specFile, 'utf8');
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return {};
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
    if (!kv) continue;
    let val = kv[2].trim();
    val = val.replace(/\s+#.*$/, '').trim().replace(/^["']|["']$/g, '');
    data[kv[1]] = val;
  }
  return data;
}

function inspectMount(worktree, store) {
  const linkPath = path.join(worktree, MOUNT_NAME);
  let stat;
  try {
    stat = fs.lstatSync(linkPath);
  } catch (e) {
    if (e.code === 'ENOENT') return { state: 'none', linkPath };
    die(`cannot inspect ${linkPath}: ${e.message}`);
  }
  if (!stat.isSymbolicLink()) return { state: 'real', linkPath };
  const target = cleanLinkTarget(fs.readlinkSync(linkPath), linkPath);
  const exists = fs.existsSync(target);
  let specId = null;
  const rel = path.relative(store, target);
  if (rel && !rel.startsWith('..') && !path.isAbsolute(rel) && !rel.includes(path.sep)) {
    specId = rel;
  }
  return { state: 'link', linkPath, target, exists, specId };
}

function inspectSync(store, specId) {
  const dirtyOut = specId
    ? git(['status', '--porcelain', '--', specId], store, true).stdout.trim()
    : '';
  const dirtyFiles = dirtyOut ? dirtyOut.split(/\r?\n/).filter(Boolean) : [];

  const upstream = git(
    ['rev-parse', '--abbrev-ref', '--symbolic-full-name', `${SPECS_BRANCH}@{upstream}`],
    store,
    true
  );
  let upstreamRef = upstream.ok ? upstream.stdout.trim() : null;
  if (!upstreamRef) {
    const remoteExists = git(
      ['show-ref', '--verify', '--quiet', `refs/remotes/origin/${SPECS_BRANCH}`],
      store,
      true
    ).ok;
    if (remoteExists) upstreamRef = `origin/${SPECS_BRANCH}`;
  }

  let unpushed = null;
  if (upstreamRef) {
    const r = git(['rev-list', '--count', `${upstreamRef}..${SPECS_BRANCH}`], store, true);
    unpushed = r.ok ? Number(r.stdout.trim()) : null;
  }

  return { dirtyFiles, upstreamRef, unpushed };
}

function cmdList() {
  const store = findSpecsStore();
  console.log(`store: ${store} (${SPECS_BRANCH})`);
  const entries = fs
    .readdirSync(store, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (!entries.length) {
    console.log('  (no specs)');
    return;
  }
  for (const e of entries) {
    const fm = readFrontmatter(path.join(store, e.name));
    const meta = [];
    if (fm.status) meta.push(`status=${fm.status}`);
    if (fm.work_branch) meta.push(`branch=${fm.work_branch}`);
    if (fm.pr) meta.push(`pr=${fm.pr}`);
    console.log(`  ${e.name}${meta.length ? `  [${meta.join(', ')}]` : ''}`);
  }
}

function cmdUse(specId, worktreeArg) {
  checkSpecIdForUse(specId);
  const store = findSpecsStore();
  const worktree = resolveTargetWorktree(worktreeArg);
  if (samePath(worktree, store)) {
    die(`refusing to mount ${MOUNT_NAME} inside the ${SPECS_BRANCH} store itself`);
  }

  const target = path.join(store, specId);
  if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
    die(`spec directory does not exist in store: ${target}`);
  }

  const linkPath = path.join(worktree, MOUNT_NAME);
  let existing = null;
  try {
    existing = fs.lstatSync(linkPath);
  } catch (e) {
    if (e.code !== 'ENOENT') die(`cannot inspect ${linkPath}: ${e.message}`);
  }
  if (existing) {
    if (!existing.isSymbolicLink()) {
      die(`refusing to replace a real directory/file at ${linkPath} — delete it manually first`);
    }
    removeLink(linkPath);
  }

  try {
    if (process.platform === 'win32') fs.symlinkSync(target, linkPath, 'junction');
    else fs.symlinkSync(target, linkPath, 'dir');
  } catch (e) {
    die(`cannot create link ${linkPath} -> ${target}: ${e.message}`);
  }
  console.log(`${linkPath} -> ${target}`);
}

function cmdInit(specId, worktreeArg) {
  checkSpecIdForInit(specId);
  const store = findSpecsStore();
  const worktree = resolveTargetWorktree(worktreeArg);
  if (samePath(worktree, store)) {
    die(`refusing to run init inside the ${SPECS_BRANCH} store itself`);
  }

  const target = path.join(store, specId);
  if (fs.existsSync(target)) {
    die(`spec already exists: ${target} (use "use ${specId}" to mount it)`);
  }

  const type = specId.split('-')[1];
  const branchRes = git(['rev-parse', '--abbrev-ref', 'HEAD'], worktree, true);
  const workBranch = branchRes.ok && branchRes.stdout.trim() !== 'HEAD' ? branchRes.stdout.trim() : '';

  fs.mkdirSync(target, { recursive: true });
  const content = [
    '---',
    `id: ${specId}`,
    `type: ${type}`,
    'base_branch: main',
    `work_branch: ${workBranch}`,
    'pr: ',
    'status: draft',
    '---',
    '',
    `# ${specId}`,
    '',
    '## 目标',
    '',
    '## 范围与非目标',
    '',
    '## 方案',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(target, 'spec.md'), content, 'utf8');
  console.log(`created ${path.join(target, 'spec.md')}`);
  cmdUse(specId, worktree);
}

function cmdRemove(worktreeArg) {
  const worktree = resolveTargetWorktree(worktreeArg);
  const linkPath = path.join(worktree, MOUNT_NAME);
  let stat;
  try {
    stat = fs.lstatSync(linkPath);
  } catch (e) {
    if (e.code === 'ENOENT') {
      console.log(`no link at ${linkPath}`);
      return;
    }
    die(`cannot inspect ${linkPath}: ${e.message}`);
  }
  if (!stat.isSymbolicLink()) {
    die(`refusing to remove a real directory/file at ${linkPath} — nothing deleted`);
  }
  removeLink(linkPath);
  console.log(`removed ${linkPath}`);
}

function cmdStatus(worktreeArg) {
  const store = findSpecsStore();
  const worktree = resolveTargetWorktree(worktreeArg);
  const mount = inspectMount(worktree, store);

  console.log(`worktree: ${worktree}`);
  console.log(`store:    ${store} (${SPECS_BRANCH})`);

  if (mount.state === 'none') {
    console.log(`mount:    none (run "node scripts/link-spec.mjs use <spec-id>")`);
    return;
  }
  if (mount.state === 'real') {
    console.log(`mount:    ${mount.linkPath} (WARNING: real directory/file, not a link)`);
    return;
  }

  console.log(`mount:    ${mount.linkPath} -> ${mount.target} (${mount.exists ? 'ok' : 'MISSING'})`);
  if (!mount.specId) return;

  const sync = inspectSync(store, mount.specId);
  const syncParts = [];
  syncParts.push(sync.dirtyFiles.length ? `${sync.dirtyFiles.length} uncommitted file(s)` : 'clean');
  if (!sync.upstreamRef) syncParts.push(`no upstream for ${SPECS_BRANCH}`);
  else if (sync.unpushed > 0) syncParts.push(`${sync.unpushed} unpushed commit(s) vs ${sync.upstreamRef}`);
  else syncParts.push(`synced with ${sync.upstreamRef}`);
  console.log(`sync:     ${syncParts.join('; ')}`);
  console.log(`trailer:  Spec: ${mount.specId}`);
  console.log(`pr-link:  Spec: [${mount.specId}](../blob/${SPECS_BRANCH}/${mount.specId}/spec.md)`);
}

function cmdCheck(worktreeArg, strict) {
  const wts = listWorktrees();
  const storeEntry = wts.find((w) => w.branch === `refs/heads/${SPECS_BRANCH}`);
  if (!storeEntry) return;
  const store = storeEntry.path;

  const worktree = resolveTargetWorktree(worktreeArg);
  if (samePath(worktree, store)) return;

  const mount = inspectMount(worktree, store);
  if (mount.state !== 'link' || !mount.specId) return;

  const warnings = [];
  if (!mount.exists) {
    warnings.push(`${MOUNT_NAME} points to missing spec directory "${mount.specId}"`);
  } else {
    const sync = inspectSync(store, mount.specId);
    if (sync.dirtyFiles.length) {
      warnings.push(
        `${mount.specId} has ${sync.dirtyFiles.length} uncommitted change(s) in ${path.relative(worktree, store) || store}`
      );
    }
    if (!sync.upstreamRef) {
      warnings.push(
        `branch "${SPECS_BRANCH}" has not been pushed to origin yet (run: git -C "${store}" push -u origin ${SPECS_BRANCH})`
      );
    } else if (sync.unpushed > 0) {
      warnings.push(
        `branch "${SPECS_BRANCH}" has ${sync.unpushed} unpushed commit(s) (run: git -C "${store}" push origin ${SPECS_BRANCH})`
      );
    }
  }

  if (!warnings.length) return;

  const useColor = process.stderr.isTTY;
  const start = useColor ? '\x1b[33m' : '';
  const end = useColor ? '\x1b[0m' : '';
  for (const w of warnings) {
    console.error(`${start}[spec-check] ${w}${end}`);
  }
  if (strict) process.exit(1);
}

function cmdInstallHook(force) {
  const commonDirRes = git(['rev-parse', '--git-common-dir'], HERE);
  const commonDir = path.resolve(HERE, commonDirRes.stdout.trim());
  const sourceHook = path.resolve(HERE, '..', '.githooks', 'pre-push');
  if (!fs.existsSync(sourceHook)) die(`hook template not found: ${sourceHook}`);

  const hooksDir = path.join(commonDir, 'hooks');
  const destHook = path.join(hooksDir, 'pre-push');
  fs.mkdirSync(hooksDir, { recursive: true });

  const marker = 'link-spec-pre-push-hook';
  if (fs.existsSync(destHook) && !force) {
    const existing = fs.readFileSync(destHook, 'utf8');
    if (!existing.includes(marker)) {
      die(`existing custom hook at ${destHook} — pass --force to overwrite`);
    }
  }

  fs.copyFileSync(sourceHook, destHook);
  try {
    fs.chmodSync(destHook, 0o755);
  } catch {
    // ignore chmod failure on Windows
  }
  console.log(`installed ${destHook} (shared across all worktrees)`);
}

const { help, pos, worktree, strict, force } = parseArgs(process.argv.slice(2));
if (help) {
  console.log(USAGE);
  process.exit(0);
}
if (!pos.length) {
  console.error(USAGE);
  process.exit(1);
}

const [cmd, arg] = pos;
if (cmd === 'list') {
  if (pos.length > 1) die(`unexpected argument "${pos[1]}"`);
  cmdList();
} else if (cmd === 'status') {
  if (pos.length > 1) die(`unexpected argument "${pos[1]}"`);
  cmdStatus(worktree);
} else if (cmd === 'use') {
  if (pos.length !== 2) die('usage: node scripts/link-spec.mjs use <spec-id> [--worktree <dir>]');
  cmdUse(arg, worktree);
} else if (cmd === 'init') {
  if (pos.length !== 2) die('usage: node scripts/link-spec.mjs init <spec-id> [--worktree <dir>]');
  cmdInit(arg, worktree);
} else if (cmd === 'remove') {
  if (pos.length > 1) die(`unexpected argument "${pos[1]}"`);
  cmdRemove(worktree);
} else if (cmd === 'check') {
  if (pos.length > 1) die(`unexpected argument "${pos[1]}"`);
  cmdCheck(worktree, strict);
} else if (cmd === 'install-hook') {
  if (pos.length > 1) die(`unexpected argument "${pos[1]}"`);
  cmdInstallHook(force);
} else {
  die(`unknown command "${cmd}" — run with --help`);
}
