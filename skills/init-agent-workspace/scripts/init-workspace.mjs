#!/usr/bin/env node
/**
 * Unified one-shot initializer for init-agent-workspace.
 * Runs all 5 steps in order (purely local, idempotent):
 *   1. Git identity gate (fail fast before touching any global or project files)
 *   2. Codex CLI global config (fill-missing-only) & dangerous-command rules
 *   3. Project Git environment (git init main, universal .gitignore, optional --remote)
 *   4. Project Agent prerequisites (empty AGENTS.md, empty .agents/skills/)
 *   5. Initial skeleton-only commit (unless --no-commit or history already exists)
 *
 * Exit codes:
 *   0 - Success
 *   1 - Execution or verification failure
 *   2 - Invalid CLI arguments
 *   3 - Permission denied
 *   4 - codex CLI not found in PATH
 *   5 - Git identity missing
 *   6 - git CLI not found in PATH
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import { runSetupCodexCli } from "./setup-codex-cli.mjs";
import {
  EXIT_OK,
  EXIT_INVALID_ARGS,
  checkGitIdentity,
  runSetupProjectSkeleton,
} from "./setup-project-skeleton.mjs";

function printHelp() {
  const text = `Usage: node scripts/init-workspace.mjs [options]

Initialize Agent prerequisites (Codex CLI global config + AGENTS.md + .agents/skills/)
and local Git environment (git init, universal .gitignore, initial skeleton commit).

Options:
  --target <dir>         Target project directory (default: current working directory)
  --codex-home <dir>     Override CODEX_HOME (default: $CODEX_HOME or ~/.codex)
  --remote <url>         Add git remote "origin" with <url> (no push or network call)
  --no-commit            Skip creating the initial skeleton commit
  --no-rules             Skip configuring Codex rules/default.rules
  --no-backup            Do not create .bak-* files for Codex config (rollback still applies)
  --dry-run              Preview planned changes without writing any files
  --json                 Output structured JSON summary
  -h, --help             Show this help message

Exit codes:
  0  Success (initialized or already up-to-date)
  1  Execution or post-write verification failure
  2  Invalid CLI arguments
  3  Permission denied
  4  codex CLI not found in PATH (no files modified)
  5  Git identity (user.name or user.email) missing (no files modified)
  6  git CLI not found in PATH (no files modified)
`;
  process.stdout.write(text);
}

function parseArgs(argv) {
  const opts = {
    targetDir: process.cwd(),
    codexHome: null,
    remote: null,
    noCommit: false,
    noRules: false,
    noBackup: false,
    dryRun: false,
    json: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      opts.help = true;
    } else if (arg === "--json") {
      opts.json = true;
    } else if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg === "--no-commit") {
      opts.noCommit = true;
    } else if (arg === "--no-rules") {
      opts.noRules = true;
    } else if (arg === "--no-backup") {
      opts.noBackup = true;
    } else if (arg === "--target") {
      if (i + 1 >= argv.length) return { error: "Missing value for --target" };
      opts.targetDir = argv[++i];
    } else if (arg.startsWith("--target=")) {
      opts.targetDir = arg.slice("--target=".length);
      if (!opts.targetDir) return { error: "Empty value for --target" };
    } else if (arg === "--codex-home") {
      if (i + 1 >= argv.length) return { error: "Missing value for --codex-home" };
      opts.codexHome = argv[++i];
    } else if (arg.startsWith("--codex-home=")) {
      opts.codexHome = arg.slice("--codex-home=".length);
      if (!opts.codexHome) return { error: "Empty value for --codex-home" };
    } else if (arg === "--remote") {
      if (i + 1 >= argv.length) return { error: "Missing value for --remote" };
      opts.remote = argv[++i];
    } else if (arg.startsWith("--remote=")) {
      opts.remote = arg.slice("--remote=".length);
      if (!opts.remote) return { error: "Empty value for --remote" };
    } else {
      return { error: `Unknown argument: ${arg}` };
    }
  }

  return { opts };
}

export function runInitWorkspace(rawOpts = {}) {
  const opts = {
    targetDir: path.resolve(rawOpts.targetDir || process.cwd()),
    codexHome: rawOpts.codexHome || null,
    remote: rawOpts.remote || null,
    noCommit: Boolean(rawOpts.noCommit),
    noRules: Boolean(rawOpts.noRules),
    noBackup: Boolean(rawOpts.noBackup),
    dryRun: Boolean(rawOpts.dryRun),
  };

  // Step 1: Git identity gate (before touching CODEX_HOME or project files)
  const gate = checkGitIdentity(opts.targetDir);
  if (!gate.ok) {
    return {
      exitCode: gate.exitCode,
      result: {
        ok: false,
        dryRun: opts.dryRun,
        failedStep: "git-identity-gate",
        targetDir: opts.targetDir,
        gitIdentity: gate.gitIdentity || null,
        error: gate.error,
      },
    };
  }

  // Step 2: Codex CLI global configuration (preflight checks `codex` before writing)
  const codexOutcome = runSetupCodexCli({
    dryRun: opts.dryRun,
    codexHome: opts.codexHome,
    noRules: opts.noRules,
    noBackup: opts.noBackup,
  });
  if (!codexOutcome.result.ok) {
    return {
      exitCode: codexOutcome.exitCode,
      result: {
        ok: false,
        dryRun: opts.dryRun,
        failedStep: "codex-global-config",
        targetDir: opts.targetDir,
        gitIdentity: gate.gitIdentity,
        codex: codexOutcome.result,
        error: codexOutcome.result.error,
      },
    };
  }

  // Steps 3-5: Project Git environment, Agent prerequisites, and initial skeleton commit
  const projectOutcome = runSetupProjectSkeleton({
    targetDir: opts.targetDir,
    remote: opts.remote,
    noCommit: opts.noCommit,
    dryRun: opts.dryRun,
    skipIdentityCheck: true,
    precheckedIdentity: gate.gitIdentity,
  });
  if (!projectOutcome.result.ok) {
    return {
      exitCode: projectOutcome.exitCode,
      result: {
        ok: false,
        dryRun: opts.dryRun,
        failedStep: "project-skeleton",
        targetDir: opts.targetDir,
        gitIdentity: gate.gitIdentity,
        codex: codexOutcome.result,
        project: projectOutcome.result,
        error: projectOutcome.result.error,
      },
    };
  }

  const codexRes = codexOutcome.result;
  const projectRes = projectOutcome.result;

  const backups = [
    codexRes.changes.configToml.backup,
    codexRes.changes.defaultRules.backup,
  ].filter(Boolean);

  const differences = [...(codexRes.changes.configToml.differences || [])];

  const warnings = [
    ...(codexRes.checks.modelCatalog?.warnings || []),
    ...(codexRes.changes.defaultRules?.warnings || []),
    ...(projectRes.warnings || []),
  ];

  const nextSteps = [
    ...(codexRes.nextSteps || []),
    ...(projectRes.nextSteps || []),
  ];

  return {
    exitCode: EXIT_OK,
    result: {
      ok: true,
      dryRun: opts.dryRun,
      targetDir: opts.targetDir,
      gitIdentity: gate.gitIdentity,
      codex: codexRes,
      project: projectRes,
      summary: {
        backups,
        differences,
        warnings,
        checks: codexRes.checks,
        nextSteps,
      },
    },
  };
}

function emitResult(result, jsonMode) {
  if (jsonMode) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return;
  }

  if (!result.ok) {
    process.stderr.write(
      `[ERROR] (${result.error.code}) [${result.failedStep || "init"}] ${result.error.message}\n`
    );
    if (result.error.details) {
      process.stderr.write(`${result.error.details}\n`);
    }
    if (result.codex?.rolledBack) {
      process.stderr.write("Modified Codex configuration files have been rolled back.\n");
    }
    return;
  }

  const mode = result.dryRun ? "DRY-RUN" : "OK";
  process.stdout.write(`[${mode}] init-agent-workspace (${result.targetDir})\n`);
  process.stdout.write(
    `- [1] git identity: ${result.gitIdentity.name} <${result.gitIdentity.email}>\n`
  );

  const cc = result.codex.changes;
  process.stdout.write(
    `- [2] codex (${result.codex.codexHome}, ${result.codex.codexVersion || "unknown"}):\n`
  );
  process.stdout.write(
    `    * config.toml: ${cc.configToml.status}` +
      (cc.configToml.backup ? ` (backup: ${cc.configToml.backup})` : "") +
      "\n"
  );
  for (const d of cc.configToml.details) {
    process.stdout.write(`      - ${d}\n`);
  }
  process.stdout.write(
    `    * default.rules: ${cc.defaultRules.status}` +
      (cc.defaultRules.backup ? ` (backup: ${cc.defaultRules.backup})` : "") +
      "\n"
  );
  for (const d of cc.defaultRules.details) {
    process.stdout.write(`      - ${d}\n`);
  }

  const pc = result.project.changes;
  process.stdout.write(
    `- [3] git repo: ${pc.gitRepo.status} (branch: ${pc.gitRepo.branch}), .gitignore: ${pc.gitignore.status}` +
      (pc.remote.status !== "skipped"
        ? `, remote (${pc.remote.name}): ${pc.remote.status} (${pc.remote.url})`
        : "") +
      "\n"
  );
  process.stdout.write(
    `- [4] project skeleton: AGENTS.md=${pc.agentsMd.status}, .agents/skills/=${pc.agentsSkillsDir.status}\n`
  );
  process.stdout.write(
    `- [5] initial commit: ${pc.initialCommit.status}` +
      (pc.initialCommit.commitHash ? ` (${pc.initialCommit.commitHash.slice(0, 7)})` : "") +
      "\n"
  );

  if (!result.dryRun) {
    const ch = result.summary.checks;
    process.stdout.write(
      `- verification: features list=${ch.codexFeaturesList.passed ? "PASS" : "FAIL"}` +
        (ch.codexExecpolicyCheck.skipped
          ? ", execpolicy check=SKIPPED"
          : `, execpolicy check=${ch.codexExecpolicyCheck.passed ? "PASS" : "FAIL"} (decision=${ch.codexExecpolicyCheck.decision})`) +
        "\n"
    );
  }

  if (result.summary.differences.length > 0) {
    process.stdout.write("- differences (preserved existing values):\n");
    for (const diff of result.summary.differences) {
      process.stdout.write(`    ~ ${diff.message}\n`);
    }
  }

  if (result.summary.warnings.length > 0) {
    process.stdout.write("- warnings:\n");
    for (const w of result.summary.warnings) {
      process.stdout.write(`    ! ${w}\n`);
    }
  }

  if (result.summary.nextSteps.length > 0) {
    process.stdout.write("- next steps:\n");
    for (const s of result.summary.nextSteps) {
      process.stdout.write(`    > ${s}\n`);
    }
  }
}

function main() {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.error) {
    const jsonMode = process.argv.includes("--json");
    emitResult(
      { ok: false, error: { code: "INVALID_ARGS", message: parsed.error } },
      jsonMode
    );
    process.exit(EXIT_INVALID_ARGS);
  }

  const { opts } = parsed;
  if (opts.help) {
    printHelp();
    process.exit(EXIT_OK);
  }

  const { exitCode, result } = runInitWorkspace(opts);
  emitResult(result, opts.json);
  process.exit(exitCode);
}

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  main();
}
