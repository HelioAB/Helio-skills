#!/usr/bin/env node
/**
 * Isolated end-to-end tests for scripts/setup-project-skeleton.mjs.
 * Uses temporary HOME (to control git identity) and temporary target directories.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SKELETON_SCRIPT = path.resolve(
  __dirname,
  "..",
  "..",
  "skills",
  "init-agent-workspace",
  "scripts",
  "setup-project-skeleton.mjs"
);

function buildIsolatedEnv(homeDir, extraEnv = {}) {
  const env = { ...process.env };
  delete env.GIT_AUTHOR_NAME;
  delete env.GIT_AUTHOR_EMAIL;
  delete env.GIT_COMMITTER_NAME;
  delete env.GIT_COMMITTER_EMAIL;
  delete env.GIT_CONFIG_GLOBAL;
  delete env.GIT_CONFIG_PARAMETERS;
  delete env.GIT_CONFIG_COUNT;
  return {
    ...env,
    HOME: homeDir,
    USERPROFILE: homeDir,
    XDG_CONFIG_HOME: path.join(homeDir, ".config"),
    GIT_CONFIG_NOSYSTEM: "1",
    ...extraEnv,
  };
}

function createFixture({ withIdentity = true } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "setup-skeleton-test-"));
  const homeDir = path.join(root, "home");
  const projectDir = path.join(root, "project");
  fs.mkdirSync(homeDir, { recursive: true });
  fs.mkdirSync(projectDir, { recursive: true });

  if (withIdentity) {
    fs.writeFileSync(
      path.join(homeDir, ".gitconfig"),
      "[user]\n\tname = Test User\n\temail = test@example.com\n",
      "utf8"
    );
  }

  return {
    root,
    homeDir,
    projectDir,
    cleanup() {
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
}

function runSkeleton(args, { homeDir, cwd, extraEnv = {} }) {
  const res = spawnSync(process.execPath, [SKELETON_SCRIPT, ...args], {
    cwd,
    encoding: "utf8",
    env: buildIsolatedEnv(homeDir, extraEnv),
    windowsHide: true,
  });
  if (res.error) throw res.error;
  return {
    status: res.status ?? 1,
    stdout: (res.stdout || "").trim(),
    stderr: (res.stderr || "").trim(),
  };
}

function runGit(args, cwd, homeDir, extraEnv = {}) {
  const res = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    env: buildIsolatedEnv(homeDir, extraEnv),
    windowsHide: true,
  });
  if (res.error) throw res.error;
  return {
    status: res.status ?? 1,
    stdout: (res.stdout || "").trim(),
    stderr: (res.stderr || "").trim(),
  };
}

test("blocks before modifying any files when git identity is missing", () => {
  const fx = createFixture({ withIdentity: false });
  try {
    const res = runSkeleton(["--target", fx.projectDir, "--json"], {
      homeDir: fx.homeDir,
      cwd: fx.projectDir,
    });
    assert.equal(res.status, 5);
    const data = JSON.parse(res.stdout);
    assert.equal(data.ok, false);
    assert.equal(data.error.code, "GIT_IDENTITY_MISSING");
    assert.match(data.error.details, /git config --global user\.name/);
    assert.match(data.error.details, /git config --global user\.email/);

    // Neither projectDir nor homeDir should have any files created
    assert.deepEqual(fs.readdirSync(fx.projectDir), []);
    assert.deepEqual(fs.readdirSync(fx.homeDir), []);
  } finally {
    fx.cleanup();
  }
});

test("blocks when only user.name is set and user.email is missing", () => {
  const fx = createFixture({ withIdentity: false });
  try {
    fs.writeFileSync(
      path.join(fx.homeDir, ".gitconfig"),
      "[user]\n\tname = Only Name\n",
      "utf8"
    );
    const res = runSkeleton(["--target", fx.projectDir, "--json"], {
      homeDir: fx.homeDir,
      cwd: fx.projectDir,
    });
    assert.equal(res.status, 5);
    const data = JSON.parse(res.stdout);
    assert.equal(data.error.code, "GIT_IDENTITY_MISSING");
    assert.deepEqual(fs.readdirSync(fx.projectDir), []);
  } finally {
    fx.cleanup();
  }
});

test("initializes empty project with main branch, universal .gitignore, empty AGENTS.md, .agents/skills/, and skeleton-only initial commit", () => {
  const fx = createFixture({ withIdentity: true });
  try {
    // Place an unrelated business file beforehand; initial commit must NOT include it
    fs.writeFileSync(path.join(fx.projectDir, "app.js"), "console.log('hi');\n", "utf8");

    const res = runSkeleton(["--target", fx.projectDir, "--json"], {
      homeDir: fx.homeDir,
      cwd: fx.projectDir,
    });
    assert.equal(res.status, 0, res.stderr || res.stdout);
    const data = JSON.parse(res.stdout);
    assert.equal(data.ok, true);
    assert.equal(data.changes.gitRepo.status, "initialized");
    assert.equal(data.changes.gitRepo.branch, "main");
    assert.equal(data.changes.gitignore.status, "created");
    assert.equal(data.changes.agentsMd.status, "created");
    assert.equal(data.changes.agentsSkillsDir.status, "created");
    assert.equal(data.changes.initialCommit.status, "created");
    assert.ok(data.changes.initialCommit.commitHash);

    // Verify AGENTS.md is empty and .agents/skills/ is an empty directory
    assert.equal(fs.readFileSync(path.join(fx.projectDir, "AGENTS.md"), "utf8"), "");
    assert.equal(
      fs.statSync(path.join(fx.projectDir, ".agents", "skills")).isDirectory(),
      true
    );

    // Verify default branch and no remotes
    assert.equal(
      runGit(["symbolic-ref", "--short", "HEAD"], fx.projectDir, fx.homeDir).stdout,
      "main"
    );
    assert.equal(runGit(["remote"], fx.projectDir, fx.homeDir).stdout, "");

    // Verify initial commit contains ONLY .gitignore and AGENTS.md
    const commitFiles = runGit(
      ["show", "--pretty=format:", "--name-only", "HEAD"],
      fx.projectDir,
      fx.homeDir
    )
      .stdout.split("\n")
      .filter(Boolean)
      .sort();
    assert.deepEqual(commitFiles, [".gitignore", "AGENTS.md"]);

    // Verify .gitignore rules: .agents/skills/, tmp/, temp/ ignored; .scratch/ NOT ignored
    assert.equal(
      runGit(["check-ignore", ".agents/skills/foo"], fx.projectDir, fx.homeDir).status,
      0
    );
    assert.equal(
      runGit(["check-ignore", "tmp/cache.txt"], fx.projectDir, fx.homeDir).status,
      0
    );
    assert.equal(
      runGit(["check-ignore", "temp/file.txt"], fx.projectDir, fx.homeDir).status,
      0
    );
    assert.notEqual(
      runGit(["check-ignore", ".scratch/notes.md"], fx.projectDir, fx.homeDir).status,
      0
    );

    // Rerun should be completely idempotent with no new commit
    const rerun = runSkeleton(["--target", fx.projectDir, "--json"], {
      homeDir: fx.homeDir,
      cwd: fx.projectDir,
    });
    assert.equal(rerun.status, 0, rerun.stderr || rerun.stdout);
    const data2 = JSON.parse(rerun.stdout);
    assert.equal(data2.changes.gitRepo.status, "unchanged");
    assert.equal(data2.changes.gitignore.status, "unchanged");
    assert.equal(data2.changes.agentsMd.status, "unchanged");
    assert.equal(data2.changes.agentsSkillsDir.status, "unchanged");
    assert.equal(data2.changes.initialCommit.status, "skipped-existing-history");

    const commitCount = runGit(
      ["rev-list", "--count", "HEAD"],
      fx.projectDir,
      fx.homeDir
    ).stdout;
    assert.equal(commitCount, "1");
  } finally {
    fx.cleanup();
  }
});

test("preserves existing git repo, branch, .gitignore, AGENTS.md, and commit history", () => {
  const fx = createFixture({ withIdentity: true });
  try {
    runGit(["init", "--initial-branch=develop"], fx.projectDir, fx.homeDir);
    fs.writeFileSync(path.join(fx.projectDir, ".gitignore"), "custom-ignore/\n", "utf8");
    fs.writeFileSync(path.join(fx.projectDir, "AGENTS.md"), "# Custom Agents\n", "utf8");
    runGit(["add", "."], fx.projectDir, fx.homeDir);
    runGit(["commit", "-m", "feat: existing commit"], fx.projectDir, fx.homeDir);

    const res = runSkeleton(["--target", fx.projectDir, "--json"], {
      homeDir: fx.homeDir,
      cwd: fx.projectDir,
    });
    assert.equal(res.status, 0, res.stderr || res.stdout);
    const data = JSON.parse(res.stdout);
    assert.equal(data.changes.gitRepo.status, "unchanged");
    assert.equal(data.changes.gitRepo.branch, "develop");
    assert.equal(data.changes.gitignore.status, "unchanged");
    assert.equal(data.changes.agentsMd.status, "unchanged");
    assert.equal(data.changes.agentsSkillsDir.status, "created");
    assert.equal(data.changes.initialCommit.status, "skipped-existing-history");

    assert.equal(
      fs.readFileSync(path.join(fx.projectDir, ".gitignore"), "utf8"),
      "custom-ignore/\n"
    );
    assert.equal(
      fs.readFileSync(path.join(fx.projectDir, "AGENTS.md"), "utf8"),
      "# Custom Agents\n"
    );
    assert.equal(
      runGit(["rev-list", "--count", "HEAD"], fx.projectDir, fx.homeDir).stdout,
      "1"
    );
  } finally {
    fx.cleanup();
  }
});

test("supports --dry-run, --no-commit, --remote <url>, and env-based git identity", () => {
  const fx = createFixture({ withIdentity: false });
  const envIdentity = {
    GIT_AUTHOR_NAME: "Env User",
    GIT_AUTHOR_EMAIL: "env@example.com",
    GIT_COMMITTER_NAME: "Env User",
    GIT_COMMITTER_EMAIL: "env@example.com",
  };
  try {
    // Dry-run does not touch disk
    const dry = runSkeleton(
      [
        "--target",
        fx.projectDir,
        "--remote",
        "https://example.com/demo.git",
        "--dry-run",
        "--json",
      ],
      { homeDir: fx.homeDir, cwd: fx.projectDir, extraEnv: envIdentity }
    );
    assert.equal(dry.status, 0, dry.stderr || dry.stdout);
    const dryData = JSON.parse(dry.stdout);
    assert.equal(dryData.dryRun, true);
    assert.equal(dryData.changes.gitRepo.status, "would-init");
    assert.equal(dryData.changes.remote.status, "would-add");
    assert.deepEqual(fs.readdirSync(fx.projectDir), []);

    // Run with --no-commit and --remote
    const res = runSkeleton(
      [
        "--target",
        fx.projectDir,
        "--remote",
        "https://example.com/demo.git",
        "--no-commit",
        "--json",
      ],
      { homeDir: fx.homeDir, cwd: fx.projectDir, extraEnv: envIdentity }
    );
    assert.equal(res.status, 0, res.stderr || res.stdout);
    const data = JSON.parse(res.stdout);
    assert.equal(data.changes.initialCommit.status, "skipped-by-flag");
    assert.equal(data.changes.remote.status, "added");
    assert.equal(
      runGit(["remote", "get-url", "origin"], fx.projectDir, fx.homeDir).stdout,
      "https://example.com/demo.git"
    );
    assert.notEqual(
      runGit(["rev-parse", "--verify", "HEAD"], fx.projectDir, fx.homeDir).status,
      0
    );

    // Rerun with a different remote URL preserves existing remote and warns
    const conflict = runSkeleton(
      [
        "--target",
        fx.projectDir,
        "--remote",
        "https://example.com/other.git",
        "--no-commit",
        "--json",
      ],
      { homeDir: fx.homeDir, cwd: fx.projectDir, extraEnv: envIdentity }
    );
    assert.equal(conflict.status, 0, conflict.stderr || conflict.stdout);
    const conflictData = JSON.parse(conflict.stdout);
    assert.equal(conflictData.changes.remote.status, "preserved");
    assert.ok(conflictData.warnings.length > 0);
    assert.equal(
      runGit(["remote", "get-url", "origin"], fx.projectDir, fx.homeDir).stdout,
      "https://example.com/demo.git"
    );
  } finally {
    fx.cleanup();
  }
});
