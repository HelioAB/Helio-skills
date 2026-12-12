#!/usr/bin/env node
/**
 * Isolated end-to-end tests for scripts/setup-codex-cli.mjs.
 * Uses a temporary CODEX_HOME and a fake `codex` executable stub on PATH.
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
  "skills",
  "init-agent-workspace",
  "scripts",
  "setup-codex-cli.mjs"
);

function createFakeCodex(binDir, {
  version = "codex-cli 0.174.0",
  featuresExit = 0,
  featuresStderr = "",
  execpolicyExit = 0,
  execpolicyDecision = "prompt",
} = {}) {
  fs.mkdirSync(binDir, { recursive: true });
  const scriptPath = path.join(binDir, "codex");
  const script = `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args[0] === "--version") {
  process.stdout.write(${JSON.stringify(version + "\n")});
  process.exit(0);
}
if (args[0] === "features" && args[1] === "list") {
  if (${featuresExit} !== 0) {
    process.stderr.write(${JSON.stringify(featuresStderr || "invalid config.toml\n")});
    process.exit(${featuresExit});
  }
  process.stdout.write("features ok\\n");
  process.exit(0);
}
if (args[0] === "execpolicy" && args[1] === "check") {
  if (${execpolicyExit} !== 0) {
    process.stderr.write("invalid rules\\n");
    process.exit(${execpolicyExit});
  }
  process.stdout.write(JSON.stringify({ decision: ${JSON.stringify(execpolicyDecision)} }) + "\\n");
  process.exit(0);
}
process.stderr.write("unexpected args: " + args.join(" ") + "\\n");
process.exit(1);
`;
  fs.writeFileSync(scriptPath, script, { mode: 0o755 });
  return scriptPath;
}

function createFixture(codexOpts) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "setup-codex-cli-test-"));
  const codexHome = path.join(root, "codex-home");
  const binDir = path.join(root, "bin");
  if (codexOpts !== null) {
    createFakeCodex(binDir, codexOpts);
  } else {
    fs.mkdirSync(binDir, { recursive: true });
  }
  return {
    root,
    codexHome,
    binDir,
    cleanup() {
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
}

function runSetup(args, { codexHome, binDir, emptyPath = false }) {
  const env = {
    ...process.env,
    CODEX_HOME: codexHome,
    PATH: emptyPath
      ? binDir
      : `${binDir}${path.delimiter}${process.env.PATH || ""}`,
  };
  const res = spawnSync(process.execPath, [SETUP_SCRIPT, ...args], {
    encoding: "utf8",
    env,
    windowsHide: true,
  });
  if (res.error) throw res.error;
  return {
    status: res.status ?? 1,
    stdout: (res.stdout || "").trim(),
    stderr: (res.stderr || "").trim(),
  };
}

test("fills all recommended keys and 4 rules in empty CODEX_HOME without legacy 3 keys, and rerun is idempotent", () => {
  const fx = createFixture();
  try {
    const first = runSetup(["--json"], fx);
    assert.equal(first.status, 0, first.stderr || first.stdout);
    const data1 = JSON.parse(first.stdout);
    assert.equal(data1.ok, true);
    assert.equal(data1.changes.configToml.status, "created");
    assert.equal(data1.changes.defaultRules.status, "created");
    assert.deepEqual(data1.changes.configToml.differences, []);
    assert.equal(data1.changes.configToml.backup, null);
    assert.equal(data1.changes.defaultRules.backup, null);

    const configText = fs.readFileSync(path.join(fx.codexHome, "config.toml"), "utf8");
    assert.match(configText, /^sandbox_mode = "danger-full-access"$/m);
    assert.match(configText, /^approval_policy = "on-request"$/m);
    assert.match(configText, /^approvals_reviewer = "auto_review"$/m);
    assert.match(configText, /^\[tui\]$/m);
    assert.match(configText, /"model-with-reasoning"/);
    assert.match(configText, /"context-used"/);
    assert.match(configText, /"used-tokens"/);
    assert.match(configText, /"current-dir"/);

    // Must NOT write the removed legacy 3 keys
    assert.doesNotMatch(configText, /\bweb_search\b/);
    assert.doesNotMatch(configText, /\bmodel_reasoning_summary\b/);
    assert.doesNotMatch(configText, /\bshow_raw_agent_reasoning\b/);

    const rulesText = fs.readFileSync(
      path.join(fx.codexHome, "rules", "default.rules"),
      "utf8"
    );
    assert.equal(
      (rulesText.match(/# >>> init-agent-workspace:codex-dangerous-rules >>>/g) || []).length,
      1
    );
    assert.equal((rulesText.match(/prefix_rule\(/g) || []).length, 4);

    // Rerun should be completely idempotent and create no backup files
    const second = runSetup(["--json"], fx);
    assert.equal(second.status, 0, second.stderr || second.stdout);
    const data2 = JSON.parse(second.stdout);
    assert.equal(data2.changes.configToml.status, "unchanged");
    assert.equal(data2.changes.defaultRules.status, "unchanged");
    assert.equal(data2.changes.configToml.backup, null);
    assert.equal(data2.changes.defaultRules.backup, null);

    const backups = fs
      .readdirSync(fx.codexHome)
      .filter((name) => name.includes(".bak-"));
    assert.deepEqual(backups, []);
  } finally {
    fx.cleanup();
  }
});

test("preserves existing user values, status_line, and legacy 3 keys while reporting differences", () => {
  const fx = createFixture();
  try {
    fs.mkdirSync(fx.codexHome, { recursive: true });
    const initialConfig = [
      "# user comment",
      'sandbox_mode = "workspace-write"',
      'web_search = "cached"',
      'model_reasoning_summary = "none"',
      "show_raw_agent_reasoning = true",
      "",
      "[tui]",
      'status_line = ["model-with-reasoning", "current-dir"]',
      "",
      "[mcp_servers.demo]",
      'command = "demo"',
      "",
    ].join("\n");
    fs.writeFileSync(path.join(fx.codexHome, "config.toml"), initialConfig, "utf8");

    // Dry-run reports differences and does not modify disk or create backup
    const dry = runSetup(["--dry-run", "--json"], fx);
    assert.equal(dry.status, 0, dry.stderr || dry.stdout);
    const dryData = JSON.parse(dry.stdout);
    assert.equal(dryData.dryRun, true);
    assert.equal(dryData.changes.configToml.status, "would-update");
    assert.equal(dryData.changes.configToml.differences.length, 2);
    assert.equal(
      fs.readFileSync(path.join(fx.codexHome, "config.toml"), "utf8"),
      initialConfig
    );

    // Real run fills only missing keys and preserves all user values
    const res = runSetup(["--json"], fx);
    assert.equal(res.status, 0, res.stderr || res.stdout);
    const data = JSON.parse(res.stdout);
    assert.equal(data.changes.configToml.status, "updated");
    assert.ok(data.changes.configToml.backup, "should create backup on update");

    const diffKeys = data.changes.configToml.differences.map((d) => d.key).sort();
    assert.deepEqual(diffKeys, ["sandbox_mode", "tui.status_line"]);

    const updated = fs.readFileSync(path.join(fx.codexHome, "config.toml"), "utf8");
    // Preserved user values & legacy 3 keys
    assert.match(updated, /^# user comment$/m);
    assert.match(updated, /^sandbox_mode = "workspace-write"$/m);
    assert.match(updated, /^web_search = "cached"$/m);
    assert.match(updated, /^model_reasoning_summary = "none"$/m);
    assert.match(updated, /^show_raw_agent_reasoning = true$/m);
    assert.match(updated, /^status_line = \["model-with-reasoning", "current-dir"\]$/m);
    assert.match(updated, /^\[mcp_servers\.demo\]$/m);

    // Filled missing keys before first table header
    const firstTableIdx = updated.indexOf("[tui]");
    const approvalIdx = updated.indexOf('approval_policy = "on-request"');
    const reviewerIdx = updated.indexOf('approvals_reviewer = "auto_review"');
    assert.ok(approvalIdx !== -1 && approvalIdx < firstTableIdx);
    assert.ok(reviewerIdx !== -1 && reviewerIdx < firstTableIdx);
  } finally {
    fx.cleanup();
  }
});

test("cleans legacy [sandbox_workspace_write], migrates legacy rules block, preserves custom rules with warning, and inspects model_catalog_json", () => {
  const fx = createFixture();
  try {
    fs.mkdirSync(path.join(fx.codexHome, "rules"), { recursive: true });
    const catalogPath = path.join(fx.codexHome, "catalog.json");
    fs.writeFileSync(
      catalogPath,
      JSON.stringify({ models: [{ slug: "my-model", context_window: 128000 }] }),
      "utf8"
    );

    const initialConfig = [
      'sandbox_mode = "danger-full-access"',
      'approval_policy = "on-request"',
      'approvals_reviewer = "auto_review"',
      `model_catalog_json = ${JSON.stringify(catalogPath)}`,
      "",
      "[sandbox_workspace_write]",
      "network_access = true",
      "",
      "[tui]",
      'status_line = ["model-with-reasoning", "context-used", "used-tokens", "current-dir"]',
      "",
    ].join("\n");
    fs.writeFileSync(path.join(fx.codexHome, "config.toml"), initialConfig, "utf8");

    const initialRules = [
      "# custom user rule",
      "prefix_rule(",
      '    pattern = ["rm", "-rf"],',
      '    decision = "forbidden",',
      '    justification = "never allow rm -rf",',
      ")",
      "",
      "# >>> init-project:codex-dangerous-rules >>>",
      "prefix_rule(",
      '    pattern = ["git", "reset", "--hard"],',
      '    decision = "prompt",',
      ")",
      "# <<< init-project:codex-dangerous-rules <<<",
      "",
    ].join("\n");
    fs.writeFileSync(
      path.join(fx.codexHome, "rules", "default.rules"),
      initialRules,
      "utf8"
    );

    const res = runSetup(["--json"], fx);
    assert.equal(res.status, 0, res.stderr || res.stdout);
    const data = JSON.parse(res.stdout);

    const updatedConfig = fs.readFileSync(path.join(fx.codexHome, "config.toml"), "utf8");
    assert.doesNotMatch(updatedConfig, /\[sandbox_workspace_write\]/);
    assert.doesNotMatch(updatedConfig, /network_access/);

    const updatedRules = fs.readFileSync(
      path.join(fx.codexHome, "rules", "default.rules"),
      "utf8"
    );
    assert.doesNotMatch(updatedRules, /init-project:codex-dangerous-rules/);
    assert.match(updatedRules, /init-agent-workspace:codex-dangerous-rules/);
    assert.match(updatedRules, /decision = "forbidden"/);
    assert.ok(
      data.changes.defaultRules.warnings.some((w) => w.includes('"rm"')),
      "should warn about preserved custom rule"
    );
    assert.ok(
      data.checks.modelCatalog.warnings.some((w) => w.includes("my-model")),
      "should warn about missing fields in model_catalog_json"
    );
  } finally {
    fx.cleanup();
  }
});

test("exits with code 4 and touches no files when codex is missing from PATH", () => {
  const fx = createFixture(null);
  try {
    const res = runSetup(["--json"], { ...fx, emptyPath: true });
    assert.equal(res.status, 4);
    const data = JSON.parse(res.stdout);
    assert.equal(data.ok, false);
    assert.equal(data.error.code, "CODEX_NOT_FOUND");
    assert.equal(fs.existsSync(fx.codexHome), false);
  } finally {
    fx.cleanup();
  }
});

test("rolls back modified files when post-write verification fails", () => {
  const fx = createFixture({ featuresExit: 1, featuresStderr: "parse error" });
  try {
    fs.mkdirSync(fx.codexHome, { recursive: true });
    const originalConfig = 'model = "gpt-5"\n';
    fs.writeFileSync(path.join(fx.codexHome, "config.toml"), originalConfig, "utf8");

    const res = runSetup(["--json"], fx);
    assert.equal(res.status, 1);
    const data = JSON.parse(res.stdout);
    assert.equal(data.ok, false);
    assert.equal(data.rolledBack, true);
    assert.equal(data.error.code, "CONFIG_VERIFY_FAILED");

    assert.equal(
      fs.readFileSync(path.join(fx.codexHome, "config.toml"), "utf8"),
      originalConfig
    );
    assert.equal(
      fs.existsSync(path.join(fx.codexHome, "rules", "default.rules")),
      false
    );
  } finally {
    fx.cleanup();
  }
});

test("rolls back when execpolicy check returns non-prompt decision", () => {
  const fx = createFixture({ execpolicyDecision: "allow" });
  try {
    const res = runSetup(["--json"], fx);
    assert.equal(res.status, 1);
    const data = JSON.parse(res.stdout);
    assert.equal(data.ok, false);
    assert.equal(data.rolledBack, true);
    assert.equal(data.error.code, "RULES_VERIFY_FAILED");
    assert.equal(fs.existsSync(path.join(fx.codexHome, "config.toml")), false);
    assert.equal(
      fs.existsSync(path.join(fx.codexHome, "rules", "default.rules")),
      false
    );
  } finally {
    fx.cleanup();
  }
});
