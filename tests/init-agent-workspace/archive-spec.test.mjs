#!/usr/bin/env node
/**
 * Isolated end-to-end smoke tests for scripts/archive-spec.mjs.
 * Uses temporary bare remote + working clone repositories (fully offline).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARCHIVE_SCRIPT = path.resolve(
  __dirname,
  "..",
  "..",
  "drafts",
  "init-agent-workspace",
  "scripts",
  "archive-spec.mjs"
);

function run(cmd, args, cwd, extraEnv = {}) {
  const res = spawnSync(cmd, args, {
    cwd,
    encoding: "utf8",
    windowsHide: true,
    env: { ...process.env, ...extraEnv },
  });
  if (res.error) throw res.error;
  return {
    status: res.status ?? 1,
    stdout: (res.stdout || "").trim(),
    stderr: (res.stderr || "").trim(),
  };
}

function git(args, cwd) {
  const res = run("git", args, cwd);
  if (res.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed in ${cwd}: ${res.stderr || res.stdout}`);
  }
  return res.stdout;
}

function createFixture({ withRemote = true } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "archive-spec-test-"));
  const bareDir = path.join(root, "remote.git");
  const workDir = path.join(root, "work");

  if (withRemote) {
    fs.mkdirSync(bareDir, { recursive: true });
    git(["init", "--bare", "--initial-branch=main"], bareDir);
  }

  fs.mkdirSync(workDir, { recursive: true });
  git(["init", "--initial-branch=main"], workDir);
  git(["config", "user.name", "Test Bot"], workDir);
  git(["config", "user.email", "test@example.com"], workDir);

  fs.writeFileSync(path.join(workDir, "README.md"), "# Test Repo\n", "utf8");
  git(["add", "README.md"], workDir);
  git(["commit", "-m", "chore: initial commit"], workDir);

  // Initialize meta/specs orphan branch
  git(["checkout", "--orphan", "meta/specs"], workDir);
  git(["rm", "-rf", "."], workDir);
  fs.writeFileSync(path.join(workDir, "README.md"), "# Archived Specs\n", "utf8");
  git(["add", "README.md"], workDir);
  git(["commit", "-m", "chore: init meta/specs"], workDir);

  // Switch back to main
  git(["checkout", "main"], workDir);

  if (withRemote) {
    git(["remote", "add", "origin", bareDir], workDir);
    git(["push", "-u", "origin", "main"], workDir);
    git(["push", "-u", "origin", "meta/specs"], workDir);
    git(["remote", "set-head", "origin", "main"], workDir);
  }

  return {
    root,
    bareDir,
    workDir,
    cleanup() {
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
}

function listTempArchiveDirs() {
  return fs
    .readdirSync(os.tmpdir())
    .filter((name) => name.startsWith("archive-spec-") && !name.startsWith("archive-spec-test-"));
}

test("archives .specs from feat/* branch to remote meta/specs and removes .specs from branch", () => {
  const fx = createFixture();
  const tempBefore = new Set(listTempArchiveDirs());
  try {
    git(["checkout", "-b", "feat/add-login"], fx.workDir);
    const specDir = path.join(fx.workDir, ".specs", "login");
    fs.mkdirSync(specDir, { recursive: true });
    fs.writeFileSync(path.join(specDir, "spec.md"), "# Login Spec\n", "utf8");
    fs.writeFileSync(path.join(specDir, "notes.txt"), "research notes\n", "utf8");
    git(["add", ".specs"], fx.workDir);
    git(["commit", "-m", "docs: add login spec"], fx.workDir);

    const res = run(process.execPath, [ARCHIVE_SCRIPT], fx.workDir);
    assert.equal(res.status, 0, `Expected exit 0, got ${res.status}: ${res.stderr}`);

    // 1. Current branch .specs/ is removed and committed, working tree is clean
    assert.equal(fs.existsSync(path.join(fx.workDir, ".specs")), false);
    assert.equal(git(["status", "--porcelain"], fx.workDir), "");
    assert.match(git(["log", "-1", "--pretty=%s"], fx.workDir), /remove \.specs after archiving/);

    // 2. Remote bare meta/specs has the archived directory with complete content
    const topEntries = git(["ls-tree", "--name-only", "meta/specs"], fx.bareDir).split(/\r?\n/);
    const archivedDir = topEntries.find((e) => /^\d{8}-feat-add-login$/.test(e));
    assert.ok(archivedDir, `Expected YYYYMMDD-feat-add-login in remote meta/specs, got: ${topEntries}`);

    const archivedSpec = git(["show", `meta/specs:${archivedDir}/login/spec.md`], fx.bareDir);
    assert.equal(archivedSpec, "# Login Spec");
    const archivedNotes = git(["show", `meta/specs:${archivedDir}/login/notes.txt`], fx.bareDir);
    assert.equal(archivedNotes, "research notes");

    const archiveLog = git(["log", "-1", "--pretty=%B", "meta/specs"], fx.bareDir);
    assert.match(archiveLog, /Source-Branch: feat\/add-login/);

    // 3. No stray temporary worktree or temp directory
    const wtList = git(["worktree", "list", "--porcelain"], fx.workDir);
    const wtCount = wtList.split(/\r?\n/).filter((l) => l.startsWith("worktree ")).length;
    assert.equal(wtCount, 1, `Expected only main worktree, got:\n${wtList}`);

    const tempAfter = listTempArchiveDirs().filter((d) => !tempBefore.has(d));
    assert.deepEqual(tempAfter, [], `Expected no leftover temp dirs, got: ${tempAfter}`);
  } finally {
    fx.cleanup();
  }
});

test("rejects execution on main, dirty worktree/index, or missing/empty .specs without modifying git state", () => {
  const fx = createFixture();
  try {
    const mainHeadBefore = git(["rev-parse", "main"], fx.workDir);
    const specsHeadBefore = git(["rev-parse", "meta/specs"], fx.workDir);

    // Case A: on main branch (even if .specs exists)
    const mainSpec = path.join(fx.workDir, ".specs");
    fs.mkdirSync(mainSpec, { recursive: true });
    fs.writeFileSync(path.join(mainSpec, "a.md"), "a\n", "utf8");
    const onMainRes = run(process.execPath, [ARCHIVE_SCRIPT], fx.workDir);
    assert.notEqual(onMainRes.status, 0);
    assert.match(onMainRes.stderr, /protected trunk branch/i);
    fs.rmSync(mainSpec, { recursive: true, force: true });

    // Switch to feat/* branch
    git(["checkout", "-b", "feat/guard-check"], fx.workDir);

    // Case B: missing .specs
    const featHeadBefore = git(["rev-parse", "HEAD"], fx.workDir);
    const missingRes = run(process.execPath, [ARCHIVE_SCRIPT], fx.workDir);
    assert.notEqual(missingRes.status, 0);
    assert.match(missingRes.stderr, /does not exist/i);

    // Case C: empty .specs directory
    fs.mkdirSync(path.join(fx.workDir, ".specs", "empty-sub"), { recursive: true });
    const emptyRes = run(process.execPath, [ARCHIVE_SCRIPT], fx.workDir);
    assert.notEqual(emptyRes.status, 0);
    assert.match(emptyRes.stderr, /is empty/i);
    fs.rmSync(path.join(fx.workDir, ".specs"), { recursive: true, force: true });

    // Commit a valid .specs first
    fs.mkdirSync(path.join(fx.workDir, ".specs"), { recursive: true });
    fs.writeFileSync(path.join(fx.workDir, ".specs", "spec.md"), "# Guard\n", "utf8");
    git(["add", ".specs"], fx.workDir);
    git(["commit", "-m", "docs: add spec"], fx.workDir);
    const featWithSpecHead = git(["rev-parse", "HEAD"], fx.workDir);

    // Case D: unstaged working tree modification
    fs.writeFileSync(path.join(fx.workDir, "README.md"), "# Dirty\n", "utf8");
    const dirtyWtRes = run(process.execPath, [ARCHIVE_SCRIPT], fx.workDir);
    assert.notEqual(dirtyWtRes.status, 0);
    assert.match(dirtyWtRes.stderr, /uncommitted changes/i);

    // Case E: staged modification
    git(["add", "README.md"], fx.workDir);
    const dirtyIndexRes = run(process.execPath, [ARCHIVE_SCRIPT], fx.workDir);
    assert.notEqual(dirtyIndexRes.status, 0);
    assert.match(dirtyIndexRes.stderr, /uncommitted changes/i);

    // Verify no commits or branch pointers were altered
    assert.equal(git(["rev-parse", "main"], fx.workDir), mainHeadBefore);
    assert.equal(git(["rev-parse", "meta/specs"], fx.workDir), specsHeadBefore);
    assert.equal(git(["rev-parse", "HEAD"], fx.workDir), featWithSpecHead);
    assert.notEqual(featWithSpecHead, featHeadBefore);
  } finally {
    fx.cleanup();
  }
});

test("supports custom dir override, --pr, --dropped, and --local-only offline mode", () => {
  const fx = createFixture({ withRemote: false });
  try {
    git(["checkout", "-b", "feat/abandoned-idea"], fx.workDir);
    fs.mkdirSync(path.join(fx.workDir, ".specs"), { recursive: true });
    fs.writeFileSync(path.join(fx.workDir, ".specs", "spec.md"), "# Dropped\n", "utf8");
    git(["add", ".specs"], fx.workDir);
    git(["commit", "-m", "docs: add dropped spec"], fx.workDir);

    const res = run(
      process.execPath,
      [ARCHIVE_SCRIPT, "--dir", "20261209-custom-dropped", "--pr", "123", "--dropped", "--local-only"],
      fx.workDir
    );
    assert.equal(res.status, 0, `Expected exit 0, got ${res.status}: ${res.stderr}`);

    assert.equal(fs.existsSync(path.join(fx.workDir, ".specs")), false);
    const archivedSpec = git(["show", "meta/specs:20261209-custom-dropped/spec.md"], fx.workDir);
    assert.equal(archivedSpec, "# Dropped");

    const commitMsg = git(["log", "-1", "--pretty=%B", "meta/specs"], fx.workDir);
    assert.match(commitMsg, /archive\(20261209-custom-dropped\): archive dropped \.specs from feat\/abandoned-idea/);
    assert.match(commitMsg, /Source-Branch: feat\/abandoned-idea/);
    assert.match(commitMsg, /PR: #123/);
    assert.match(commitMsg, /Status: dropped/);
  } finally {
    fx.cleanup();
  }
});

test("preserves .specs and cleans up temporary worktree when push to remote meta/specs fails", () => {
  const fx = createFixture({ withRemote: true });
  const tempBefore = new Set(listTempArchiveDirs());
  try {
    // Install a rejecting pre-receive hook on the bare remote to simulate push failure
    const hookPath = path.join(fx.bareDir, "hooks", "pre-receive");
    fs.writeFileSync(hookPath, "#!/bin/sh\necho 'simulated remote rejection' >&2\nexit 1\n", {
      mode: 0o755,
    });

    git(["checkout", "-b", "feat/push-fail"], fx.workDir);
    fs.mkdirSync(path.join(fx.workDir, ".specs"), { recursive: true });
    fs.writeFileSync(path.join(fx.workDir, ".specs", "spec.md"), "# Keep Me\n", "utf8");
    git(["add", ".specs"], fx.workDir);
    git(["commit", "-m", "docs: add spec before push failure"], fx.workDir);

    const branchHeadBefore = git(["rev-parse", "HEAD"], fx.workDir);
    const specsHeadBefore = git(["rev-parse", "meta/specs"], fx.workDir);

    const res = run(process.execPath, [ARCHIVE_SCRIPT], fx.workDir);
    assert.notEqual(res.status, 0, "Expected non-zero exit when push fails");

    // Current branch .specs/ must remain intact and no cleanup commit created
    assert.equal(fs.existsSync(path.join(fx.workDir, ".specs", "spec.md")), true);
    assert.equal(git(["rev-parse", "HEAD"], fx.workDir), branchHeadBefore);
    assert.equal(git(["rev-parse", "meta/specs"], fx.workDir), specsHeadBefore);

    // Temporary worktree and temp dir must be cleaned up
    const wtList = git(["worktree", "list", "--porcelain"], fx.workDir);
    const wtCount = wtList.split(/\r?\n/).filter((l) => l.startsWith("worktree ")).length;
    assert.equal(wtCount, 1);

    const tempAfter = listTempArchiveDirs().filter((d) => !tempBefore.has(d));
    assert.deepEqual(tempAfter, []);
  } finally {
    fx.cleanup();
  }
});
