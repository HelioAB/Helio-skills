#!/usr/bin/env node
/**
 * Isolated end-to-end smoke tests for scripts/setup-spec-archive.mjs.
 * Verifies first-time initialization, idempotent recalibration, local pre-commit
 * hook behavior (block on main, allow on feat/*, preserve existing hook logic),
 * workflow guard content, and graceful offline degradation for Squash Merge.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SETUP_SCRIPT = path.resolve(
  __dirname,
  "..",
  "..",
  "drafts",
  "init-agent-workspace",
  "scripts",
  "setup-spec-archive.mjs"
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

function createRepoFixture({ withExistingHook = false, withExistingSpecsBranch = false } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "setup-spec-archive-test-"));
  const bareDir = path.join(root, "remote.git");
  const workDir = path.join(root, "work");

  fs.mkdirSync(bareDir, { recursive: true });
  git(["init", "--bare", "--initial-branch=main"], bareDir);

  fs.mkdirSync(workDir, { recursive: true });
  git(["init", "--initial-branch=main"], workDir);
  git(["config", "user.name", "Test Bot"], workDir);
  git(["config", "user.email", "test@example.com"], workDir);

  fs.writeFileSync(path.join(workDir, "README.md"), "# Demo\n", "utf8");
  fs.writeFileSync(path.join(workDir, ".gitignore"), "node_modules/\n.specs/\n", "utf8");
  fs.writeFileSync(path.join(workDir, "AGENTS.md"), "# AGENTS.md\n\nExisting rules.\n", "utf8");

  if (withExistingHook) {
    const hookDir = path.join(workDir, ".githooks");
    fs.mkdirSync(hookDir, { recursive: true });
    fs.writeFileSync(
      path.join(hookDir, "pre-commit"),
      [
        "#!/bin/sh",
        'if [ -f "FORBIDDEN.txt" ]; then',
        '  echo "existing-hook: FORBIDDEN.txt is not allowed" >&2',
        "  exit 1",
        "fi",
        "",
      ].join("\n"),
      { mode: 0o755 }
    );
  }

  git(["add", "."], workDir);
  git(["commit", "-m", "chore: initial commit"], workDir);

  git(["remote", "add", "origin", bareDir], workDir);
  git(["push", "-u", "origin", "main"], workDir);
  git(["remote", "set-head", "origin", "main"], workDir);

  if (withExistingSpecsBranch) {
    git(["checkout", "--orphan", "meta/specs"], workDir);
    git(["rm", "-rf", "."], workDir);
    fs.mkdirSync(path.join(workDir, "20261201-feat-legacy"), { recursive: true });
    fs.writeFileSync(path.join(workDir, "20261201-feat-legacy", "spec.md"), "# Legacy\n", "utf8");
    git(["add", "."], workDir);
    git(["commit", "-m", "docs: legacy spec"], workDir);
    git(["push", "-u", "origin", "meta/specs"], workDir);
    git(["checkout", "main"], workDir);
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

test("initializes meta/specs, archive script, workflow guard, pre-commit hook, and stays idempotent on rerun", () => {
  const fx = createRepoFixture();
  try {
    // First run (note: local bare remote is non-GitHub, so Squash Merge degrades gracefully)
    const firstRes = run(process.execPath, [SETUP_SCRIPT, "--repo", fx.workDir, "--json"], fx.workDir);
    assert.equal(firstRes.status, 0, `First run failed: ${firstRes.stderr}`);
    const firstReport = JSON.parse(firstRes.stdout);
    assert.equal(firstReport.ok, true);

    // 1. meta/specs initialized locally and pushed to bare remote
    const remoteSpecsFiles = git(["ls-tree", "--name-only", "meta/specs"], fx.bareDir);
    assert.match(remoteSpecsFiles, /README\.md/);

    // 2. scripts/archive-spec.mjs distributed and runnable (--help)
    const targetArchiveScript = path.join(fx.workDir, "scripts", "archive-spec.mjs");
    assert.equal(fs.existsSync(targetArchiveScript), true);
    const helpRes = run(process.execPath, [targetArchiveScript, "--help"], fx.workDir);
    assert.equal(helpRes.status, 0);

    // 3. GitHub Actions workflow generated with proper guard checks
    const wfPath = path.join(fx.workDir, ".github", "workflows", "specs-guard.yml");
    assert.equal(fs.existsSync(wfPath), true);
    const wfContent = fs.readFileSync(wfPath, "utf8");
    assert.match(wfContent, /pull_request:/);
    assert.match(wfContent, /git ls-tree -r --name-only HEAD -- \.specs/);
    assert.match(wfContent, /node scripts\/archive-spec\.mjs/);

    // 4. .githooks/pre-commit configured and core.hooksPath enabled
    assert.equal(git(["config", "--local", "--get", "core.hooksPath"], fx.workDir), ".githooks");
    const hookContent1 = fs.readFileSync(path.join(fx.workDir, ".githooks", "pre-commit"), "utf8");
    assert.match(hookContent1, /init-project:specs-pre-commit-guard/);

    // 5. .gitignore no longer ignores .specs/
    const gitignore = fs.readFileSync(path.join(fx.workDir, ".gitignore"), "utf8");
    assert.doesNotMatch(gitignore, /^\.specs\/?$/m);

    // 6. Squash Merge gracefully degraded with clear manual follow-up
    assert.ok(firstReport.warnings.length > 0);
    assert.ok(firstReport.manualSteps.some((s) => /Allow squash merging/i.test(s)));

    // Second run: idempotent calibration
    const secondRes = run(process.execPath, [SETUP_SCRIPT, "--repo", fx.workDir, "--json"], fx.workDir);
    assert.equal(secondRes.status, 0, `Second run failed: ${secondRes.stderr}`);
    const secondReport = JSON.parse(secondRes.stdout);
    for (const item of [
      "branch:meta/specs",
      "scripts/archive-spec.mjs",
      ".github/workflows/specs-guard.yml",
      ".githooks/pre-commit",
      "git:core.hooksPath",
      ".gitignore",
      "AGENTS.md",
    ]) {
      const entry = secondReport.changes.find((c) => c.item === item);
      assert.ok(entry, `Missing report entry for ${item}`);
      assert.equal(entry.status, "unchanged", `Expected ${item} unchanged on rerun, got ${entry.status}`);
    }

    const hookContent2 = fs.readFileSync(path.join(fx.workDir, ".githooks", "pre-commit"), "utf8");
    assert.equal(hookContent2, hookContent1);
    const guardMatches = hookContent2.match(/# >>> init-project:specs-pre-commit-guard >>>/g) || [];
    assert.equal(guardMatches.length, 1);
  } finally {
    fx.cleanup();
  }
});

test("preserves existing meta/specs history and existing pre-commit hook logic while guarding main vs feat/*", () => {
  const fx = createRepoFixture({ withExistingHook: true, withExistingSpecsBranch: true });
  try {
    const legacySpecsSha = git(["rev-parse", "meta/specs"], fx.workDir);

    const setupRes = run(process.execPath, [SETUP_SCRIPT, "--repo", fx.workDir, "--offline"], fx.workDir);
    assert.equal(setupRes.status, 0, `Setup failed: ${setupRes.stderr}`);

    // Existing meta/specs history untouched
    assert.equal(git(["rev-parse", "meta/specs"], fx.workDir), legacySpecsSha);
    assert.equal(git(["show", "meta/specs:20261201-feat-legacy/spec.md"], fx.workDir), "# Legacy");

    // Commit setup changes on main first (no .specs/ staged)
    git(["add", "."], fx.workDir);
    git(["commit", "-m", "chore: apply spec archive setup"], fx.workDir);

    // 1. On main: committing staged .specs/ must be blocked by pre-commit hook
    fs.mkdirSync(path.join(fx.workDir, ".specs"), { recursive: true });
    fs.writeFileSync(path.join(fx.workDir, ".specs", "spec.md"), "# Should block\n", "utf8");
    git(["add", ".specs"], fx.workDir);
    const blockOnMain = run("git", ["commit", "-m", "bad: commit specs on main"], fx.workDir);
    assert.notEqual(blockOnMain.status, 0, "Expected commit with .specs/ on main to be blocked");
    assert.match(blockOnMain.stderr, /refusing to commit \.specs\/ directly to main/i);

    // Clean up staged .specs on main
    git(["reset", "HEAD", ".specs"], fx.workDir);
    fs.rmSync(path.join(fx.workDir, ".specs"), { recursive: true, force: true });

    // 2. On feat/*: committing .specs/ must be allowed
    git(["checkout", "-b", "feat/allow-specs"], fx.workDir);
    fs.mkdirSync(path.join(fx.workDir, ".specs"), { recursive: true });
    fs.writeFileSync(path.join(fx.workDir, ".specs", "spec.md"), "# Allowed on feat\n", "utf8");
    git(["add", ".specs"], fx.workDir);
    const allowOnFeat = run("git", ["commit", "-m", "docs: commit specs on feat"], fx.workDir);
    assert.equal(allowOnFeat.status, 0, `Expected commit on feat/* to pass: ${allowOnFeat.stderr}`);

    // 3. Existing pre-commit hook logic must still be active
    fs.writeFileSync(path.join(fx.workDir, "FORBIDDEN.txt"), "nope\n", "utf8");
    git(["add", "FORBIDDEN.txt"], fx.workDir);
    const existingHookRes = run("git", ["commit", "-m", "test: trigger existing hook"], fx.workDir);
    assert.notEqual(existingHookRes.status, 0, "Expected existing pre-commit hook check to block");
    assert.match(existingHookRes.stderr, /existing-hook: FORBIDDEN\.txt is not allowed/);
  } finally {
    fx.cleanup();
  }
});
