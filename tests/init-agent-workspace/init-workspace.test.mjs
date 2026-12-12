#!/usr/bin/env node
/**
 * Isolated end-to-end tests for the unified 5-step flow in scripts/init-workspace.mjs.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INIT_SCRIPT = path.resolve(
  __dirname,
  "..",
  "..",
  "skills",
  "init-agent-workspace",
  "scripts",
  "init-workspace.mjs"
);

function createFakeCodex(binDir) {
  fs.mkdirSync(binDir, { recursive: true });
  const scriptPath = path.join(binDir, "codex");
  const script = `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args[0] === "--version") {
  process.stdout.write("codex-cli 0.174.0\\n");
  process.exit(0);
}
if (args[0] === "features" && args[1] === "list") {
  process.stdout.write("features ok\\n");
  process.exit(0);
}
if (args[0] === "execpolicy" && args[1] === "check") {
  process.stdout.write(JSON.stringify({ decision: "prompt" }) + "\\n");
  process.exit(0);
}
process.exit(1);
`;
  fs.writeFileSync(scriptPath, script, { mode: 0o755 });
  return scriptPath;
}

function createFixture({ withIdentity = true, withCodex = true } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "init-workspace-e2e-"));
  const homeDir = path.join(root, "home");
  const codexHome = path.join(root, "codex-home");
  const projectDir = path.join(root, "project");
  const binDir = path.join(root, "bin");

  fs.mkdirSync(homeDir, { recursive: true });
  fs.mkdirSync(projectDir, { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });

  if (withIdentity) {
    fs.writeFileSync(
      path.join(homeDir, ".gitconfig"),
      "[user]\n\tname = E2E User\n\temail = e2e@example.com\n",
      "utf8"
    );
  }
  if (withCodex) {
    createFakeCodex(binDir);
  }

  return {
    root,
    homeDir,
    codexHome,
    projectDir,
    binDir,
    cleanup() {
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
}

function buildEnv(fx, { omitCodexFromPath = false } = {}) {
  const env = { ...process.env };
  delete env.GIT_AUTHOR_NAME;
  delete env.GIT_AUTHOR_EMAIL;
  delete env.GIT_COMMITTER_NAME;
  delete env.GIT_COMMITTER_EMAIL;
  delete env.GIT_CONFIG_GLOBAL;
  delete env.GIT_CONFIG_PARAMETERS;
  delete env.GIT_CONFIG_COUNT;

  let pathVal = `${fx.binDir}${path.delimiter}${process.env.PATH || ""}`;
  if (omitCodexFromPath) {
    // Expose only `git` inside an isolated bin directory so any host `codex` is invisible
    const gitOnlyBin = path.join(fx.root, "git-only-bin");
    fs.mkdirSync(gitOnlyBin, { recursive: true });
    const gitRes = spawnSync("which", ["git"], { encoding: "utf8" });
    const realGit = gitRes.status === 0 ? gitRes.stdout.trim() : "/usr/bin/git";
    const gitLink = path.join(gitOnlyBin, "git");
    if (!fs.existsSync(gitLink)) {
      fs.symlinkSync(realGit, gitLink);
    }
    pathVal = gitOnlyBin;
  }

  return {
    ...env,
    HOME: fx.homeDir,
    USERPROFILE: fx.homeDir,
    XDG_CONFIG_HOME: path.join(fx.homeDir, ".config"),
    GIT_CONFIG_NOSYSTEM: "1",
    CODEX_HOME: fx.codexHome,
    PATH: pathVal,
  };
}

function runInit(args, fx, envOpts = {}) {
  const res = spawnSync(process.execPath, [INIT_SCRIPT, ...args], {
    cwd: fx.projectDir,
    encoding: "utf8",
    env: buildEnv(fx, envOpts),
    windowsHide: true,
  });
  if (res.error) throw res.error;
  return {
    status: res.status ?? 1,
    stdout: (res.stdout || "").trim(),
    stderr: (res.stderr || "").trim(),
  };
}

test("step 1 gate blocks without touching projectDir or CODEX_HOME when git identity is missing", () => {
  const fx = createFixture({ withIdentity: false, withCodex: true });
  try {
    const res = runInit(["--target", fx.projectDir, "--json"], fx);
    assert.equal(res.status, 5);
    const data = JSON.parse(res.stdout);
    assert.equal(data.ok, false);
    assert.equal(data.failedStep, "git-identity-gate");
    assert.equal(data.error.code, "GIT_IDENTITY_MISSING");

    assert.deepEqual(fs.readdirSync(fx.projectDir), []);
    assert.equal(fs.existsSync(fx.codexHome), false);
  } finally {
    fx.cleanup();
  }
});

test("step 2 preflight blocks without touching CODEX_HOME or projectDir when codex is missing", () => {
  const fx = createFixture({ withIdentity: true, withCodex: false });
  try {
    const res = runInit(["--target", fx.projectDir, "--json"], fx, {
      omitCodexFromPath: true,
    });
    assert.equal(res.status, 4);
    const data = JSON.parse(res.stdout);
    assert.equal(data.ok, false);
    assert.equal(data.failedStep, "codex-global-config");
    assert.equal(data.error.code, "CODEX_NOT_FOUND");

    assert.equal(fs.existsSync(fx.codexHome), false);
    assert.deepEqual(fs.readdirSync(fx.projectDir), []);
  } finally {
    fx.cleanup();
  }
});

test("runs all 5 steps end-to-end on empty project + empty CODEX_HOME, supports --dry-run, and is idempotent on rerun", () => {
  const fx = createFixture({ withIdentity: true, withCodex: true });
  try {
    // Dry-run touches nothing
    const dry = runInit(["--target", fx.projectDir, "--dry-run", "--json"], fx);
    assert.equal(dry.status, 0, dry.stderr || dry.stdout);
    const dryData = JSON.parse(dry.stdout);
    assert.equal(dryData.ok, true);
    assert.equal(dryData.dryRun, true);
    assert.equal(fs.existsSync(fx.codexHome), false);
    assert.deepEqual(fs.readdirSync(fx.projectDir), []);

    // Real run completes all 5 steps
    const first = runInit(["--target", fx.projectDir, "--json"], fx);
    assert.equal(first.status, 0, first.stderr || first.stdout);
    const d1 = JSON.parse(first.stdout);
    assert.equal(d1.ok, true);
    assert.equal(d1.codex.changes.configToml.status, "created");
    assert.equal(d1.codex.changes.defaultRules.status, "created");
    assert.equal(d1.project.changes.gitRepo.status, "initialized");
    assert.equal(d1.project.changes.gitRepo.branch, "main");
    assert.equal(d1.project.changes.gitignore.status, "created");
    assert.equal(d1.project.changes.agentsMd.status, "created");
    assert.equal(d1.project.changes.agentsSkillsDir.status, "created");
    assert.equal(d1.project.changes.initialCommit.status, "created");
    assert.equal(d1.summary.checks.codexFeaturesList.passed, true);
    assert.equal(d1.summary.checks.codexExecpolicyCheck.passed, true);
    assert.ok(d1.summary.nextSteps.length > 0);

    // Rerun is completely idempotent
    const second = runInit(["--target", fx.projectDir, "--json"], fx);
    assert.equal(second.status, 0, second.stderr || second.stdout);
    const d2 = JSON.parse(second.stdout);
    assert.equal(d2.ok, true);
    assert.equal(d2.codex.changes.configToml.status, "unchanged");
    assert.equal(d2.codex.changes.defaultRules.status, "unchanged");
    assert.deepEqual(d2.summary.backups, []);
    assert.equal(d2.project.changes.gitRepo.status, "unchanged");
    assert.equal(d2.project.changes.gitignore.status, "unchanged");
    assert.equal(d2.project.changes.agentsMd.status, "unchanged");
    assert.equal(d2.project.changes.agentsSkillsDir.status, "unchanged");
    assert.equal(d2.project.changes.initialCommit.status, "skipped-existing-history");
  } finally {
    fx.cleanup();
  }
});

test("passes through --no-commit and --remote and aggregates Codex config differences", () => {
  const fx = createFixture({ withIdentity: true, withCodex: true });
  try {
    fs.mkdirSync(fx.codexHome, { recursive: true });
    fs.writeFileSync(
      path.join(fx.codexHome, "config.toml"),
      'sandbox_mode = "read-only"\n',
      "utf8"
    );

    const res = runInit(
      [
        "--target",
        fx.projectDir,
        "--remote",
        "https://example.com/repo.git",
        "--no-commit",
        "--json",
      ],
      fx
    );
    assert.equal(res.status, 0, res.stderr || res.stdout);
    const data = JSON.parse(res.stdout);
    assert.equal(data.ok, true);
    assert.equal(data.project.changes.remote.status, "added");
    assert.equal(data.project.changes.initialCommit.status, "skipped-by-flag");
    assert.equal(data.summary.backups.length, 1);
    assert.equal(data.summary.differences.length, 1);
    assert.equal(data.summary.differences[0].key, "sandbox_mode");
  } finally {
    fx.cleanup();
  }
});
