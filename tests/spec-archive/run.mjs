#!/usr/bin/env node
// End-to-end & static acceptance test suite for `.specs/spec-archive/spec.md`.
// Zero dependencies, Node >= 18.
//
// Usage:
//   node tests/spec-archive/run.mjs             # run all groups
//   node tests/spec-archive/run.mjs --e2e       # archive-spec.mjs E2E tests (isolated temp repos)
//   node tests/spec-archive/run.mjs --hooks     # .githooks/pre-commit tests (isolated temp repos)
//   node tests/spec-archive/run.mjs --init      # init-project spec-archive initializer E2E & idempotency
//   node tests/spec-archive/run.mjs --repo      # static & migration checks on this repo + init-project
//
// Optional env overrides (if CLI flags or paths differ during implementation):
//   ARCHIVE_SCRIPT         path to archive-spec.mjs (default: <repo>/scripts/archive-spec.mjs)
//   INIT_PROJECT_DIR       path to init-project repo (default: D:\11__Deliverables\D-001__init-project-env)
//   INIT_SCRIPT            path to init-project spec-archive setup script (default: auto-detect under INIT_PROJECT_DIR/scripts)
//   ARCHIVE_NAME_FLAG      flag to override target archive directory name (default: --name)
//   ARCHIVE_PR_FLAG        flag to pass PR number (default: --pr)
//   ARCHIVE_DROPPED_FLAG   flag to mark dropped branch (default: --dropped)
//   ARCHIVE_NO_PUSH_FLAG   flag for offline/local-only archive without pushing (default: --no-push)

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..');

const CONFIG = {
  archiveScript: process.env.ARCHIVE_SCRIPT || path.join(REPO_ROOT, 'scripts', 'archive-spec.mjs'),
  initProjectDir: process.env.INIT_PROJECT_DIR || 'D:\\11__Deliverables\\D-001__init-project-env',
  initScript: process.env.INIT_SCRIPT || '',
  nameFlag: process.env.ARCHIVE_NAME_FLAG || '--name',
  prFlag: process.env.ARCHIVE_PR_FLAG || '--pr',
  droppedFlag: process.env.ARCHIVE_DROPPED_FLAG || '--dropped',
  noPushFlag: process.env.ARCHIVE_NO_PUSH_FLAG || '--no-push',
};

const CLAUDE_POINTER_EXPECTED = [
  '@AGENTS.md',
  '',
  '<!-- 固定指针文件：永远不要编辑本文件，所有约定只写 AGENTS.md。此不变式由 .githooks/pre-commit 强制。 -->',
].join('\n');

// ---------- CLI group selection ----------

const cliFlags = new Set(process.argv.slice(2));
const ALL_GROUPS = ['e2e', 'hooks', 'init', 'repo'];
const selectedGroups = ALL_GROUPS.filter((g) => cliFlags.has(`--${g}`));
const activeGroups = new Set(selectedGroups.length > 0 ? selectedGroups : ALL_GROUPS);

// ---------- minimal runner ----------

let passed = 0;
let failed = 0;

function test(group, name, fn) {
  if (!activeGroups.has(group)) return;
  const label = `[${group}] ${name}`;
  try {
    fn();
    passed++;
    console.log(`ok   ${label}`);
  } catch (err) {
    failed++;
    console.log(`FAIL ${label}`);
    for (const line of String(err?.stack || err).split(/\r?\n/)) {
      console.log(`     ${line}`);
    }
  }
}

// ---------- process & git helpers ----------

function cleanEnv(extra = {}) {
  const env = { ...process.env };
  for (const key of [
    'GIT_DIR',
    'GIT_WORK_TREE',
    'GIT_INDEX_FILE',
    'GIT_OBJECT_DIRECTORY',
    'GIT_ALTERNATE_OBJECT_DIRECTORIES',
    'GIT_COMMON_DIR',
    'GIT_PREFIX',
  ]) {
    delete env[key];
  }
  return { ...env, ...extra };
}

function runCmd(cmd, args, { cwd, env = {} } = {}) {
  const res = spawnSync(cmd, args, {
    cwd,
    encoding: 'utf8',
    env: cleanEnv(env),
    maxBuffer: 32 * 1024 * 1024,
  });
  if (res.error) throw res.error;
  return res;
}

function git(args, cwd, { allowFail = false, env = {} } = {}) {
  const res = runCmd('git', args, { cwd, env });
  if (!allowFail && res.status !== 0) {
    throw new Error(
      `git ${args.join(' ')} failed (exit ${res.status})\nstdout:\n${res.stdout}\nstderr:\n${res.stderr}`,
    );
  }
  return res;
}

function runNode(scriptPath, args = [], { cwd, env = {} } = {}) {
  assert.ok(fs.existsSync(scriptPath), `script not found: ${scriptPath}`);
  return runCmd(process.execPath, [scriptPath, ...args], { cwd, env });
}

function withTempDir(prefix, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function writeFiles(baseDir, files) {
  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = path.join(baseDir, relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
  }
}

function listTreeFiles(repoDir, ref) {
  const res = git(['ls-tree', '-r', '--name-only', ref], repoDir);
  return res.stdout
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function readTreeFile(repoDir, ref, filePath) {
  return git(['show', `${ref}:${filePath}`], repoDir).stdout.replace(/\r\n/g, '\n');
}

function countWorktrees(repoDir) {
  const out = git(['worktree', 'list', '--porcelain'], repoDir).stdout;
  return out
    .split(/\r?\n/)
    .filter((line) => line.startsWith('worktree '))
    .length;
}

/**
 * Create an isolated `bare remote + working clone` fixture.
 * Optionally seeds `meta/specs` orphan branch with a legacy archive directory.
 */
function createBareAndClone(rootDir, { seedMetaSpecs = true, legacyDir = '20260101-feat-legacy' } = {}) {
  const bareDir = path.join(rootDir, 'remote.git');
  const workDir = path.join(rootDir, 'work');
  const tmpSandbox = path.join(rootDir, 'tmp-sandbox');
  fs.mkdirSync(bareDir, { recursive: true });
  fs.mkdirSync(workDir, { recursive: true });
  fs.mkdirSync(tmpSandbox, { recursive: true });

  git(['init', '--bare', '--initial-branch=main', bareDir], rootDir);
  git(['init', '--initial-branch=main', workDir], rootDir);
  git(['config', 'user.name', 'Spec Archive Tester'], workDir);
  git(['config', 'user.email', 'tester@example.com'], workDir);
  git(['remote', 'add', 'origin', bareDir], workDir);

  writeFiles(workDir, {
    'README.md': '# Demo Repo\n',
    'AGENTS.md': '# AGENTS\n',
    '.gitignore': '.scratch/\n',
  });
  git(['add', '.'], workDir);
  git(['commit', '-m', 'chore: initial commit'], workDir);
  git(['push', '-u', 'origin', 'main'], workDir);

  if (seedMetaSpecs) {
    git(['checkout', '--orphan', 'meta/specs'], workDir);
    git(['rm', '-rf', '.'], workDir);
    writeFiles(workDir, {
      [`${legacyDir}/spec.md`]: '# Legacy Spec\n\nDo not delete or rewrite.\n',
    });
    git(['add', '.'], workDir);
    git(['commit', '-m', `docs(specs): seed ${legacyDir}`], workDir);
    git(['push', '-u', 'origin', 'meta/specs'], workDir);
    git(['checkout', 'main'], workDir);
  }

  return {
    bareDir,
    workDir,
    tmpSandbox,
    tmpEnv: {
      TMP: tmpSandbox,
      TEMP: tmpSandbox,
      TMPDIR: tmpSandbox,
    },
  };
}

function resolveInitScript() {
  if (CONFIG.initScript) return CONFIG.initScript;
  const scriptsDir = path.join(CONFIG.initProjectDir, 'scripts');
  if (!fs.existsSync(scriptsDir)) return '';
  const candidates = fs
    .readdirSync(scriptsDir)
    .filter((f) => f.endsWith('.mjs') && /spec|archive/i.test(f) && !/^archive-spec\.mjs$/i.test(f));
  return candidates.length > 0 ? path.join(scriptsDir, candidates[0]) : '';
}

function findSpecGateWorkflows(repoDir) {
  const wfDir = path.join(repoDir, '.github', 'workflows');
  if (!fs.existsSync(wfDir)) return [];
  return fs
    .readdirSync(wfDir)
    .filter((f) => /\.ya?ml$/i.test(f))
    .map((f) => ({
      name: f,
      path: path.join(wfDir, f),
      content: fs.readFileSync(path.join(wfDir, f), 'utf8'),
    }))
    .filter((wf) => /\.specs\b/.test(wf.content));
}

// ============================================================================
// Group 1: E2E tests for scripts/archive-spec.mjs
// ============================================================================

test('e2e', 'archives feat/* .specs/ to remote meta/specs, removes local .specs/, cleans temp worktree, and preserves legacy dirs', () => {
  withTempDir('spec-archive-e2e-happy-', (root) => {
    const { bareDir, workDir, tmpSandbox, tmpEnv } = createBareAndClone(root);

    git(['checkout', '-b', 'feat/demo-archive'], workDir);
    writeFiles(workDir, {
      'src/app.txt': 'feature implementation\n',
      '.specs/spec.md': '# Demo Feature Spec\n\nContent v1.\n',
      '.specs/r1/research.md': '# Round 1 Research\n',
      '.specs/r2/prototype.html': '<!doctype html><h1>Round 2 Prototype</h1>\n',
    });
    git(['add', '.'], workDir);
    git(['commit', '-m', 'feat: add demo feature with specs'], workDir);

    const res = runNode(CONFIG.archiveScript, [], { cwd: workDir, env: tmpEnv });
    assert.equal(res.status, 0, `expected exit 0, got ${res.status}\nstdout:\n${res.stdout}\nstderr:\n${res.stderr}`);

    // 1. Remote meta/specs has both legacy dir and newly archived files with identical content
    const remoteFiles = listTreeFiles(bareDir, 'meta/specs');
    assert.ok(remoteFiles.includes('20260101-feat-legacy/spec.md'), 'legacy archive directory must be preserved');

    const newSpecEntry = remoteFiles.find((f) => f.endsWith('/spec.md') && !f.startsWith('20260101-feat-legacy/'));
    assert.ok(newSpecEntry, `expected archived spec.md in remote meta/specs, got: ${JSON.stringify(remoteFiles)}`);
    const archivedDir = newSpecEntry.slice(0, -'/spec.md'.length);

    assert.ok(remoteFiles.includes(`${archivedDir}/r1/research.md`), 'r1/research.md should be archived');
    assert.ok(remoteFiles.includes(`${archivedDir}/r2/prototype.html`), 'r2/prototype.html should be archived');
    assert.equal(readTreeFile(bareDir, 'meta/specs', `${archivedDir}/spec.md`), '# Demo Feature Spec\n\nContent v1.\n');
    assert.equal(readTreeFile(bareDir, 'meta/specs', `${archivedDir}/r1/research.md`), '# Round 1 Research\n');
    assert.equal(
      readTreeFile(bareDir, 'meta/specs', `${archivedDir}/r2/prototype.html`),
      '<!doctype html><h1>Round 2 Prototype</h1>\n',
    );

    // 2. Commit message on meta/specs records source branch trace
    const archiveCommitMsg = git(['log', '-1', '--format=%B', 'meta/specs'], bareDir).stdout;
    assert.match(archiveCommitMsg, /feat\/demo-archive/, `expected source branch in commit message:\n${archiveCommitMsg}`);

    // 3. Current feature branch removed .specs/ and committed cleanly, while keeping feature code
    assert.equal(fs.existsSync(path.join(workDir, '.specs')), false, '.specs/ should be removed from working tree');
    const headFiles = listTreeFiles(workDir, 'HEAD');
    assert.ok(!headFiles.some((f) => f === '.specs' || f.startsWith('.specs/')), 'HEAD tree must not contain .specs/');
    assert.ok(headFiles.includes('src/app.txt'), 'feature code must remain intact');
    assert.equal(git(['status', '--porcelain'], workDir).stdout.trim(), '', 'working tree must be clean after archive');

    // 4. Temp worktree cleaned up and no persistent .worktree/_specs created
    assert.equal(countWorktrees(workDir), 1, 'git worktree list must contain only the main worktree');
    assert.equal(fs.existsSync(path.join(workDir, '.worktree', '_specs')), false, 'must not create .worktree/_specs');
    assert.deepEqual(fs.readdirSync(tmpSandbox), [], 'no leftover temp directories should remain in TMP');
  });
});

test('e2e', 'rejects running on main branch without modifying any branch', () => {
  withTempDir('spec-archive-e2e-main-', (root) => {
    const { bareDir, workDir, tmpEnv } = createBareAndClone(root);

    writeFiles(workDir, { '.specs/spec.md': '# Should not archive from main\n' });
    git(['add', '.specs/spec.md'], workDir);
    git(['commit', '-m', 'test: put spec on main'], workDir);

    const mainHeadBefore = git(['rev-parse', 'HEAD'], workDir).stdout.trim();
    const metaHeadBefore = git(['rev-parse', 'meta/specs'], bareDir).stdout.trim();

    const res = runNode(CONFIG.archiveScript, [], { cwd: workDir, env: tmpEnv });
    assert.notEqual(res.status, 0, 'archive-spec.mjs must refuse to run on main branch');
    assert.equal(git(['rev-parse', 'HEAD'], workDir).stdout.trim(), mainHeadBefore, 'main HEAD must remain unchanged');
    assert.equal(git(['rev-parse', 'meta/specs'], bareDir).stdout.trim(), metaHeadBefore, 'meta/specs must remain unchanged');
    assert.equal(fs.existsSync(path.join(workDir, '.specs', 'spec.md')), true, '.specs/ must not be deleted');
  });
});

test('e2e', 'rejects running when working tree or index has uncommitted changes', () => {
  withTempDir('spec-archive-e2e-dirty-', (root) => {
    const { bareDir, workDir, tmpEnv } = createBareAndClone(root);

    git(['checkout', '-b', 'feat/dirty-check'], workDir);
    writeFiles(workDir, { '.specs/spec.md': '# Dirty Check\n' });
    git(['add', '.specs/spec.md'], workDir);
    git(['commit', '-m', 'docs: add spec'], workDir);

    const metaHeadBefore = git(['rev-parse', 'meta/specs'], bareDir).stdout.trim();

    // Case A: unstaged modification
    fs.appendFileSync(path.join(workDir, 'README.md'), '\nunstaged line\n');
    const resUnstaged = runNode(CONFIG.archiveScript, [], { cwd: workDir, env: tmpEnv });
    assert.notEqual(resUnstaged.status, 0, 'must reject when unstaged changes exist');
    assert.equal(git(['rev-parse', 'meta/specs'], bareDir).stdout.trim(), metaHeadBefore);

    // Case B: staged uncommitted change
    git(['add', 'README.md'], workDir);
    const resStaged = runNode(CONFIG.archiveScript, [], { cwd: workDir, env: tmpEnv });
    assert.notEqual(resStaged.status, 0, 'must reject when staged uncommitted changes exist');
    assert.equal(git(['rev-parse', 'meta/specs'], bareDir).stdout.trim(), metaHeadBefore);

    // Case C: untracked file
    git(['reset', '--hard', 'HEAD'], workDir);
    writeFiles(workDir, { 'untracked.tmp': 'stray\n' });
    const resUntracked = runNode(CONFIG.archiveScript, [], { cwd: workDir, env: tmpEnv });
    assert.notEqual(resUntracked.status, 0, 'must reject when untracked files exist');
    assert.equal(git(['rev-parse', 'meta/specs'], bareDir).stdout.trim(), metaHeadBefore);
  });
});

test('e2e', 'rejects running when .specs/ is missing or empty', () => {
  withTempDir('spec-archive-e2e-missing-', (root) => {
    const { bareDir, workDir, tmpEnv } = createBareAndClone(root);

    git(['checkout', '-b', 'feat/no-specs'], workDir);
    const metaHeadBefore = git(['rev-parse', 'meta/specs'], bareDir).stdout.trim();

    // Missing .specs/
    const resMissing = runNode(CONFIG.archiveScript, [], { cwd: workDir, env: tmpEnv });
    assert.notEqual(resMissing.status, 0, 'must reject when .specs/ does not exist');
    assert.equal(git(['rev-parse', 'meta/specs'], bareDir).stdout.trim(), metaHeadBefore);

    // Empty .specs/ directory
    fs.mkdirSync(path.join(workDir, '.specs'), { recursive: true });
    const resEmpty = runNode(CONFIG.archiveScript, [], { cwd: workDir, env: tmpEnv });
    assert.notEqual(resEmpty.status, 0, 'must reject when .specs/ is empty');
    assert.equal(git(['rev-parse', 'meta/specs'], bareDir).stdout.trim(), metaHeadBefore);
  });
});

test('e2e', 'fail-safe: keeps local .specs/ intact and cleans temp worktree when push to meta/specs fails', () => {
  withTempDir('spec-archive-e2e-pushfail-', (root) => {
    const { workDir, tmpSandbox, tmpEnv } = createBareAndClone(root);

    git(['checkout', '-b', 'feat/push-fail'], workDir);
    writeFiles(workDir, { '.specs/spec.md': '# Must Not Lose Data\n' });
    git(['add', '.specs/spec.md'], workDir);
    git(['commit', '-m', 'docs: add spec before broken push'], workDir);

    // Break origin URL so git push fails
    git(['remote', 'set-url', 'origin', path.join(root, 'nonexistent-remote.git')], workDir);
    const headBefore = git(['rev-parse', 'HEAD'], workDir).stdout.trim();

    const res = runNode(CONFIG.archiveScript, [], { cwd: workDir, env: tmpEnv });
    assert.notEqual(res.status, 0, 'must exit non-zero when pushing meta/specs fails');
    assert.equal(fs.existsSync(path.join(workDir, '.specs', 'spec.md')), true, '.specs/ must NOT be deleted on push failure');
    assert.equal(git(['rev-parse', 'HEAD'], workDir).stdout.trim(), headBefore, 'current branch must not have a delete commit');
    assert.equal(countWorktrees(workDir), 1, 'temp worktree must still be cleaned in finally block');
    assert.deepEqual(fs.readdirSync(tmpSandbox), [], 'temp sandbox must be cleaned even after failure');
  });
});

test('e2e', 'supports custom archive dir name, --pr, --dropped, and offline execution', () => {
  withTempDir('spec-archive-e2e-flags-', (root) => {
    const { workDir, tmpSandbox, tmpEnv } = createBareAndClone(root);

    // Remove remote to guarantee true offline execution
    git(['remote', 'remove', 'origin'], workDir);

    git(['checkout', '-b', 'feat/abandoned-experiment'], workDir);
    writeFiles(workDir, {
      '.specs/spec.md': '# Abandoned Experiment\n\nKept for research reference.\n',
    });
    git(['add', '.specs/spec.md'], workDir);
    git(['commit', '-m', 'docs: experiment spec'], workDir);

    const customDir = '20261208-feat-custom-override';
    const args = [
      CONFIG.nameFlag,
      customDir,
      CONFIG.prFlag,
      '42',
      CONFIG.droppedFlag,
      CONFIG.noPushFlag,
    ];
    const res = runNode(CONFIG.archiveScript, args, { cwd: workDir, env: tmpEnv });
    assert.equal(res.status, 0, `offline archive failed (exit ${res.status})\nstdout:\n${res.stdout}\nstderr:\n${res.stderr}`);

    const metaFiles = listTreeFiles(workDir, 'meta/specs');
    assert.ok(metaFiles.includes(`${customDir}/spec.md`), `expected ${customDir}/spec.md in meta/specs, got ${JSON.stringify(metaFiles)}`);

    const msg = git(['log', '-1', '--format=%B', 'meta/specs'], workDir).stdout;
    assert.match(msg, /feat\/abandoned-experiment/, `expected branch name in commit message:\n${msg}`);
    assert.match(msg, /42/, `expected PR number 42 in commit message:\n${msg}`);
    assert.match(msg, /dropped/i, `expected dropped marker in commit message:\n${msg}`);

    assert.equal(fs.existsSync(path.join(workDir, '.specs')), false, '.specs/ should be removed after offline archive');
    assert.equal(countWorktrees(workDir), 1, 'only main worktree should remain');
    assert.deepEqual(fs.readdirSync(tmpSandbox), [], 'no leftover temp directory');
  });
});

// ============================================================================
// Group 2: Local Hook tests (.githooks/pre-commit)
// ============================================================================

test('hooks', 'blocks committing .specs/ on main, allows normal commits on main and .specs/ on feat/*', () => {
  const hookSrc = path.join(REPO_ROOT, '.githooks', 'pre-commit');
  assert.ok(fs.existsSync(hookSrc), `.githooks/pre-commit not found at ${hookSrc}`);

  withTempDir('spec-archive-hook-main-', (root) => {
    const { workDir } = createBareAndClone(root, { seedMetaSpecs: false });

    writeFiles(workDir, {
      'CLAUDE.md': `${CLAUDE_POINTER_EXPECTED}\n`,
      '.githooks/pre-commit': fs.readFileSync(hookSrc, 'utf8'),
    });
    fs.chmodSync(path.join(workDir, '.githooks', 'pre-commit'), 0o755);
    git(['add', 'CLAUDE.md', '.githooks/pre-commit'], workDir);
    git(['commit', '-m', 'chore: add hook and CLAUDE pointer'], workDir);
    git(['config', 'core.hooksPath', '.githooks'], workDir);

    // 1. Staging .specs/ on main must be blocked
    writeFiles(workDir, { '.specs/forbidden.md': '# Should be blocked on main\n' });
    git(['add', '.specs/forbidden.md'], workDir);
    const blockedMain = git(['commit', '-m', 'test: forbidden spec on main'], workDir, { allowFail: true });
    assert.notEqual(blockedMain.status, 0, 'pre-commit must block committing .specs/ on main');

    // Clean staged .specs/
    git(['reset', 'HEAD', '.specs/forbidden.md'], workDir);
    fs.rmSync(path.join(workDir, '.specs'), { recursive: true, force: true });

    // 2. Normal commit on main must pass
    writeFiles(workDir, { 'normal.txt': 'ok on main\n' });
    git(['add', 'normal.txt'], workDir);
    const okMain = git(['commit', '-m', 'chore: normal file on main'], workDir, { allowFail: true });
    assert.equal(okMain.status, 0, `normal commit on main should pass:\n${okMain.stderr}`);

    // 3. Committing .specs/ on feat/* must pass
    git(['checkout', '-b', 'feat/allow-specs'], workDir);
    writeFiles(workDir, { '.specs/allowed.md': '# Allowed on feature branch\n' });
    git(['add', '.specs/allowed.md'], workDir);
    const okFeat = git(['commit', '-m', 'docs: spec on feat branch'], workDir, { allowFail: true });
    assert.equal(okFeat.status, 0, `committing .specs/ on feat/* should pass:\n${okFeat.stderr}`);
  });
});

test('hooks', 'preserves CLAUDE.md fixed pointer invariant in this repo pre-commit hook', () => {
  const hookSrc = path.join(REPO_ROOT, '.githooks', 'pre-commit');
  assert.ok(fs.existsSync(hookSrc), `.githooks/pre-commit not found at ${hookSrc}`);

  withTempDir('spec-archive-hook-claude-', (root) => {
    const { workDir } = createBareAndClone(root, { seedMetaSpecs: false });

    writeFiles(workDir, {
      'CLAUDE.md': `${CLAUDE_POINTER_EXPECTED}\n`,
      '.githooks/pre-commit': fs.readFileSync(hookSrc, 'utf8'),
    });
    fs.chmodSync(path.join(workDir, '.githooks', 'pre-commit'), 0o755);
    git(['add', 'CLAUDE.md', '.githooks/pre-commit'], workDir);
    git(['commit', '-m', 'chore: install hook'], workDir);
    git(['config', 'core.hooksPath', '.githooks'], workDir);

    git(['checkout', '-b', 'feat/claude-check'], workDir);
    writeFiles(workDir, { 'CLAUDE.md': 'Tampered content\n' });
    git(['add', 'CLAUDE.md'], workDir);
    const blocked = git(['commit', '-m', 'test: tamper CLAUDE.md'], workDir, { allowFail: true });
    assert.notEqual(blocked.status, 0, 'pre-commit must still block edits to CLAUDE.md');
    assert.match(blocked.stderr + blocked.stdout, /CLAUDE\.md/, 'error output should mention CLAUDE.md');
  });
});

// ============================================================================
// Group 3: init-project spec-archive initializer E2E & idempotency
// ============================================================================

test('init', 'initializes a fresh repo with meta/specs, pre-commit hook, Actions workflow, archive-spec.mjs, and works end-to-end + idempotently', () => {
  const initScript = resolveInitScript();
  assert.ok(
    initScript && fs.existsSync(initScript),
    `Could not locate init-project spec-archive setup script under ${CONFIG.initProjectDir}/scripts (set INIT_SCRIPT to override)`,
  );

  withTempDir('spec-archive-init-e2e-', (root) => {
    const { bareDir, workDir, tmpSandbox, tmpEnv } = createBareAndClone(root, { seedMetaSpecs: false });

    // Pre-populate legacy .spec entries in .gitignore to verify calibration
    writeFiles(workDir, {
      '.gitignore': '.scratch/\n.spec\n.spec/\n',
    });
    git(['add', '.gitignore'], workDir);
    git(['commit', '-m', 'chore: simulate legacy gitignore'], workDir);
    git(['push', 'origin', 'main'], workDir);

    // 1. Run initializer
    const initRes = runNode(initScript, [], { cwd: workDir, env: tmpEnv });
    assert.equal(initRes.status, 0, `init script failed (exit ${initRes.status})\nstdout:\n${initRes.stdout}\nstderr:\n${initRes.stderr}`);

    // Check meta/specs orphan branch exists locally (and ideally on remote)
    const hasLocalMeta = git(['show-ref', '--verify', 'refs/heads/meta/specs'], workDir, { allowFail: true }).status === 0;
    const hasRemoteMeta = git(['show-ref', '--verify', 'refs/heads/meta/specs'], bareDir, { allowFail: true }).status === 0;
    assert.ok(hasLocalMeta || hasRemoteMeta, 'meta/specs orphan branch must be initialized');

    // Check core.hooksPath & .githooks/pre-commit
    assert.equal(git(['config', '--get', 'core.hooksPath'], workDir).stdout.trim(), '.githooks');
    assert.ok(fs.existsSync(path.join(workDir, '.githooks', 'pre-commit')), '.githooks/pre-commit must be generated');

    // Check GitHub Actions workflow gate
    const workflows = findSpecGateWorkflows(workDir);
    assert.ok(workflows.length > 0, 'GitHub Actions workflow gating .specs/ must be generated under .github/workflows/');

    // Check copied scripts/archive-spec.mjs
    const copiedArchiveScript = path.join(workDir, 'scripts', 'archive-spec.mjs');
    assert.ok(fs.existsSync(copiedArchiveScript), 'scripts/archive-spec.mjs must be copied into target repo');

    // Commit initialized files on main
    git(['add', '.'], workDir);
    git(['commit', '-m', 'chore: initialize spec archive workflow'], workDir);
    git(['push', 'origin', 'main'], workDir);

    // 2. Smoke-test generated archive-spec.mjs on a feature branch
    git(['checkout', '-b', 'feat/after-init'], workDir);
    writeFiles(workDir, { '.specs/spec.md': '# After Init Spec\n' });
    git(['add', '.specs/spec.md'], workDir);
    git(['commit', '-m', 'docs: add spec after init'], workDir);

    const archiveRes = runNode(copiedArchiveScript, [], { cwd: workDir, env: tmpEnv });
    assert.equal(archiveRes.status, 0, `generated archive-spec.mjs failed:\n${archiveRes.stderr}\n${archiveRes.stdout}`);
    assert.equal(fs.existsSync(path.join(workDir, '.specs')), false, '.specs/ should be removed after archive');

    const metaFilesAfterFirstArchive = listTreeFiles(workDir, 'meta/specs');
    assert.ok(metaFilesAfterFirstArchive.some((f) => f.endsWith('/spec.md')), 'archived spec.md must exist in meta/specs');

    // 3. Re-run initializer on main to verify idempotency (preserves meta/specs history & custom pre-commit lines)
    git(['checkout', 'main'], workDir);
    const customHookMarker = '# custom-hook-marker-should-survive';
    fs.appendFileSync(path.join(workDir, '.githooks', 'pre-commit'), `\n${customHookMarker}\n`);

    const rerunRes = runNode(initScript, [], { cwd: workDir, env: tmpEnv });
    assert.equal(rerunRes.status, 0, `re-running init script must be idempotent:\n${rerunRes.stderr}\n${rerunRes.stdout}`);

    const metaFilesAfterRerun = listTreeFiles(workDir, 'meta/specs');
    for (const f of metaFilesAfterFirstArchive) {
      assert.ok(metaFilesAfterRerun.includes(f), `idempotent rerun must preserve existing meta/specs file: ${f}`);
    }
    const hookContentAfterRerun = fs.readFileSync(path.join(workDir, '.githooks', 'pre-commit'), 'utf8');
    assert.ok(
      hookContentAfterRerun.includes(customHookMarker),
      'idempotent rerun should not blindly wipe existing custom pre-commit checks',
    );
    assert.deepEqual(fs.readdirSync(tmpSandbox), [], 'no leftover temp directory');
  });
});

// ============================================================================
// Group 4: Static & migration acceptance checks for this repo and init-project
// ============================================================================

test('repo', 'GitHub Actions workflow blocks PRs targeting main that contain .specs/', () => {
  const workflows = findSpecGateWorkflows(REPO_ROOT);
  assert.ok(workflows.length > 0, 'expected a workflow under .github/workflows/ checking .specs/');

  const combined = workflows.map((w) => w.content).join('\n');
  assert.match(combined, /pull_request/, 'workflow must trigger on pull_request');
  assert.match(combined, /\bmain\b/, 'workflow must target main branch');
  assert.match(combined, /archive-spec\.mjs/, 'workflow error message should guide user to run scripts/archive-spec.mjs');
});

test('repo', 'legacy mount infrastructure is removed and new repo files are in place', () => {
  // Removed legacy files
  assert.equal(fs.existsSync(path.join(REPO_ROOT, 'scripts', 'link-spec.mjs')), false, 'scripts/link-spec.mjs must be deleted');
  assert.equal(fs.existsSync(path.join(REPO_ROOT, '.githooks', 'pre-push')), false, '.githooks/pre-push must be deleted');

  // New archive script exists
  assert.equal(fs.existsSync(CONFIG.archiveScript), true, 'scripts/archive-spec.mjs must exist');

  // .gitignore no longer ignores .spec / .spec/
  const gitignore = fs.readFileSync(path.join(REPO_ROOT, '.gitignore'), 'utf8');
  assert.doesNotMatch(gitignore, /^\s*\.spec\/?\s*$/m, '.gitignore must not contain legacy .spec / .spec/ ignore rules');

  // .rgignore no longer has !.spec / !.spec/ (or file is removed)
  const rgignorePath = path.join(REPO_ROOT, '.rgignore');
  if (fs.existsSync(rgignorePath)) {
    const rgignore = fs.readFileSync(rgignorePath, 'utf8');
    assert.doesNotMatch(rgignore, /^\s*!\.spec\/?\s*$/m, '.rgignore must not contain legacy !.spec / !.spec/ allow rules');
  }

  // .githooks/pre-commit has both CLAUDE.md check and .specs/ main-branch guard
  const preCommit = fs.readFileSync(path.join(REPO_ROOT, '.githooks', 'pre-commit'), 'utf8');
  assert.match(preCommit, /CLAUDE\.md/, '.githooks/pre-commit must preserve CLAUDE.md pointer check');
  assert.match(preCommit, /\.specs/, '.githooks/pre-commit must guard .specs/ on main');

  // CLAUDE.md fixed pointer untouched
  const claudeMd = fs.readFileSync(path.join(REPO_ROOT, 'CLAUDE.md'), 'utf8').replace(/\r\n/g, '\n').trim();
  assert.equal(claudeMd, CLAUDE_POINTER_EXPECTED, 'CLAUDE.md must remain the exact fixed pointer');

  // AGENTS.md updated to new workflow without legacy contradictions
  const agentsMd = fs.readFileSync(path.join(REPO_ROOT, 'AGENTS.md'), 'utf8');
  assert.match(agentsMd, /\.specs\//, 'AGENTS.md should document branch-local .specs/');
  assert.match(agentsMd, /archive-spec\.mjs/, 'AGENTS.md should document scripts/archive-spec.mjs');
  assert.doesNotMatch(agentsMd, /link-spec\.mjs/, 'AGENTS.md must not reference removed scripts/link-spec.mjs');
  assert.doesNotMatch(agentsMd, /\.worktree\/_specs/, 'AGENTS.md must not reference removed .worktree/_specs');
});

test('repo', 'init-project SKILL.md routing table and references/scripts are wired up', () => {
  const skillMdPath = path.join(CONFIG.initProjectDir, 'SKILL.md');
  assert.ok(fs.existsSync(skillMdPath), `init-project SKILL.md not found at ${skillMdPath}`);

  const skillMd = fs.readFileSync(skillMdPath, 'utf8');
  assert.match(skillMd, /spec|归档|meta\/specs/i, 'init-project SKILL.md routing table should register the spec-archive submodule');

  const refMatches = [...skillMd.matchAll(/`(references\/[^`]+\.md)`/g)].map((m) => m[1]);
  const specRefs = refMatches.filter((r) => /spec|archive/i.test(r));
  assert.ok(specRefs.length > 0, 'init-project SKILL.md should link a references/*.md doc for spec-archive');
  for (const rel of specRefs) {
    assert.ok(fs.existsSync(path.join(CONFIG.initProjectDir, rel)), `referenced doc missing: ${rel}`);
  }

  const initScript = resolveInitScript();
  assert.ok(initScript && fs.existsSync(initScript), 'init-project scripts/ must include the spec-archive initializer script');

  const templateCandidates = fs
    .readdirSync(path.join(CONFIG.initProjectDir, 'scripts'))
    .filter((f) => /archive-spec/i.test(f));
  assert.ok(templateCandidates.length > 0, 'init-project scripts/ must include the archive-spec.mjs template');
});

// ---------- summary ----------

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
