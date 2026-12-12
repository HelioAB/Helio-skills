#!/usr/bin/env node
/**
 * Cross-platform (Windows / macOS / Linux) project-side Git & Agent skeleton
 * initialization script.
 * Zero external dependencies; requires Node.js 18+.
 *
 * Exit codes:
 *   0 - Success (initialized or already up-to-date)
 *   1 - Execution failure
 *   2 - Invalid CLI arguments
 *   3 - Filesystem or command permission denied
 *   5 - Git identity (user.name / user.email) missing (gate blocked, no files modified)
 *   6 - git executable not found in PATH
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const EXIT_OK = 0;
export const EXIT_ERROR = 1;
export const EXIT_INVALID_ARGS = 2;
export const EXIT_PERMISSION_DENIED = 3;
export const EXIT_GIT_IDENTITY_MISSING = 5;
export const EXIT_GIT_NOT_FOUND = 6;

const DEFAULT_BRANCH = "main";
const DEFAULT_REMOTE_NAME = "origin";
const INITIAL_COMMIT_MESSAGE = "chore: initialize workspace skeleton";

export const UNIVERSAL_GITIGNORE = `# OS (macOS / Windows / Linux)
.DS_Store
.AppleDouble
.LSOverride
._*
.Spotlight-V100
.Trashes
Thumbs.db
Desktop.ini

# Editors & IDEs
.vscode/
.idea/
*.swp
*.swo
*~
*.sublime-workspace

# Agent local skills symlinks
.agents/skills/

# Temporary directories
tmp/
temp/

# Environment secrets
.env
.env.*
!.env.example

# Node.js / JavaScript / TypeScript
node_modules/
npm-debug.log*
yarn-debug.log*
yarn-error.log*
pnpm-debug.log*
.npm/
.pnpm-store/

# Python & virtual environments
__pycache__/
*.py[cod]
*$py.class
*.egg-info/
.pytest_cache/
.mypy_cache/
.ruff_cache/
.venv/
venv/
env/
ENV/

# Build & coverage outputs
dist/
build/
coverage/
*.log
`;

// ---------------------------------------------------------------------------
// CLI Argument Parsing
// ---------------------------------------------------------------------------

function printHelp() {
  const text = `Usage: node scripts/setup-project-skeleton.mjs [options]

Initialize project-side Git repository, universal .gitignore, empty AGENTS.md,
empty .agents/skills/, and initial skeleton commit (purely local & idempotent).

Options:
  --target <dir>         Target project directory (default: current working directory)
  --remote <url>         Add git remote "origin" with <url> (no push or network call)
  --no-commit            Skip creating the initial skeleton commit
  --dry-run              Preview planned changes without writing files
  --json                 Output machine-readable JSON result
  -h, --help             Show this help message

Exit codes:
  0  Success (initialized or already up-to-date)
  1  Execution failure
  2  Invalid CLI arguments
  3  Permission denied
  5  Git identity (user.name or user.email) missing (no files modified)
  6  git CLI not found in PATH
`;
  process.stdout.write(text);
}

function parseArgs(argv) {
  const opts = {
    targetDir: process.cwd(),
    remote: null,
    noCommit: false,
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
    } else if (arg === "--target") {
      if (i + 1 >= argv.length) return { error: "Missing value for --target" };
      opts.targetDir = argv[++i];
    } else if (arg.startsWith("--target=")) {
      opts.targetDir = arg.slice("--target=".length);
      if (!opts.targetDir) return { error: "Empty value for --target" };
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

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isPermissionError(err) {
  if (!err) return false;
  if (err.code === "EACCES" || err.code === "EPERM") return true;
  const msg = String(err.message || err);
  return /os error 5|access is denied|permission denied|拒绝访问/i.test(msg);
}

function resolveExistingAncestor(dirPath) {
  let current = path.resolve(dirPath);
  while (true) {
    if (fs.existsSync(current)) return current;
    const parent = path.dirname(current);
    if (parent === current) return process.cwd();
    current = parent;
  }
}

function runGit(args, cwd) {
  const res = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    windowsHide: true,
    shell: false,
  });
  return {
    error: res.error || null,
    status: res.status ?? 1,
    stdout: (res.stdout || "").trim(),
    stderr: (res.stderr || "").trim(),
  };
}

// ---------------------------------------------------------------------------
// Step 1: Git Identity Gate (Read-Only)
// ---------------------------------------------------------------------------

export function checkGitIdentity(targetDir = process.cwd()) {
  const probeCwd = resolveExistingAncestor(targetDir);

  const ver = runGit(["--version"], probeCwd);
  if (ver.error && ver.error.code === "ENOENT") {
    return {
      ok: false,
      exitCode: EXIT_GIT_NOT_FOUND,
      error: {
        code: "GIT_NOT_FOUND",
        message: "Git CLI (`git`) was not found in PATH. No files were modified.",
      },
    };
  }
  if (ver.error || ver.status !== 0) {
    const details = `${ver.stderr}\n${ver.stdout}`.trim() || ver.error?.message;
    const perm = isPermissionError(ver.error) || isPermissionError(details);
    return {
      ok: false,
      exitCode: perm ? EXIT_PERMISSION_DENIED : EXIT_ERROR,
      error: {
        code: perm ? "PERMISSION_DENIED" : "GIT_CHECK_FAILED",
        message: "Failed to execute `git --version`. No files were modified.",
        details,
      },
    };
  }

  const nameRes = runGit(["config", "--get", "user.name"], probeCwd);
  const emailRes = runGit(["config", "--get", "user.email"], probeCwd);

  const name =
    (nameRes.status === 0 && nameRes.stdout) ||
    (process.env.GIT_AUTHOR_NAME || "").trim() ||
    (process.env.GIT_COMMITTER_NAME || "").trim() ||
    "";

  const email =
    (emailRes.status === 0 && emailRes.stdout) ||
    (process.env.GIT_AUTHOR_EMAIL || "").trim() ||
    (process.env.GIT_COMMITTER_EMAIL || "").trim() ||
    "";

  const missing = [];
  if (!name) missing.push("user.name");
  if (!email) missing.push("user.email");

  if (missing.length > 0) {
    return {
      ok: false,
      exitCode: EXIT_GIT_IDENTITY_MISSING,
      gitIdentity: { name: name || null, email: email || null },
      error: {
        code: "GIT_IDENTITY_MISSING",
        message: `Git identity is incomplete (missing: ${missing.join(", ")}). No files were modified.`,
        details: [
          "Please configure your Git identity and re-run init-agent-workspace:",
          '  git config --global user.name "Your Name"',
          '  git config --global user.email "you@example.com"',
        ].join("\n"),
      },
    };
  }

  return {
    ok: true,
    exitCode: EXIT_OK,
    gitVersion: ver.stdout,
    gitIdentity: { name, email },
  };
}

// ---------------------------------------------------------------------------
// Project-side Git & Agent Skeleton Initialization
// ---------------------------------------------------------------------------

function hasGitCommitHistory(targetDir) {
  const res = runGit(["rev-parse", "--verify", "HEAD"], targetDir);
  return !res.error && res.status === 0;
}

function getCurrentBranch(targetDir) {
  const res = runGit(["symbolic-ref", "--short", "HEAD"], targetDir);
  if (!res.error && res.status === 0 && res.stdout) return res.stdout;
  const head = runGit(["rev-parse", "--abbrev-ref", "HEAD"], targetDir);
  if (!head.error && head.status === 0 && head.stdout) return head.stdout;
  return null;
}

function getRemoteUrl(targetDir, remoteName) {
  const res = runGit(["remote", "get-url", remoteName], targetDir);
  if (!res.error && res.status === 0) return res.stdout;
  return null;
}

function initGitRepo(targetDir) {
  const initRes = runGit(["init", `--initial-branch=${DEFAULT_BRANCH}`], targetDir);
  if (!initRes.error && initRes.status === 0) {
    return { ok: true };
  }
  // Fallback for older git versions without --initial-branch
  const fallback = runGit(["init"], targetDir);
  if (fallback.error || fallback.status !== 0) {
    return {
      ok: false,
      details: `${fallback.stderr}\n${fallback.stdout}`.trim() || fallback.error?.message,
    };
  }
  const sym = runGit(["symbolic-ref", "HEAD", `refs/heads/${DEFAULT_BRANCH}`], targetDir);
  if (sym.error || sym.status !== 0) {
    return {
      ok: false,
      details: `${sym.stderr}\n${sym.stdout}`.trim() || sym.error?.message,
    };
  }
  return { ok: true };
}

export function runSetupProjectSkeleton(rawOpts = {}) {
  const opts = {
    targetDir: path.resolve(rawOpts.targetDir || process.cwd()),
    remote: rawOpts.remote || null,
    noCommit: Boolean(rawOpts.noCommit),
    dryRun: Boolean(rawOpts.dryRun),
    skipIdentityCheck: Boolean(rawOpts.skipIdentityCheck),
    precheckedIdentity: rawOpts.precheckedIdentity || null,
  };

  // Step 1: Git identity gate (before touching any file)
  let identityInfo = opts.precheckedIdentity;
  if (!opts.skipIdentityCheck) {
    const gate = checkGitIdentity(opts.targetDir);
    if (!gate.ok) {
      return {
        exitCode: gate.exitCode,
        result: {
          ok: false,
          dryRun: opts.dryRun,
          targetDir: opts.targetDir,
          gitIdentity: gate.gitIdentity || null,
          error: gate.error,
        },
      };
    }
    identityInfo = gate.gitIdentity;
  }

  const targetExists = fs.existsSync(opts.targetDir);
  const gitMarkerPath = path.join(opts.targetDir, ".git");
  const isExistingGitRepo = targetExists && fs.existsSync(gitMarkerPath);

  const gitignorePath = path.join(opts.targetDir, ".gitignore");
  const agentsMdPath = path.join(opts.targetDir, "AGENTS.md");
  const agentsSkillsDir = path.join(opts.targetDir, ".agents", "skills");

  const hasGitignore = targetExists && fs.existsSync(gitignorePath);
  const hasAgentsMd = targetExists && fs.existsSync(agentsMdPath);
  const hasAgentsSkillsDir = targetExists && fs.existsSync(agentsSkillsDir);

  const existingBranch = isExistingGitRepo ? getCurrentBranch(opts.targetDir) : null;
  const hasHistory = isExistingGitRepo ? hasGitCommitHistory(opts.targetDir) : false;
  const existingRemoteUrl = isExistingGitRepo
    ? getRemoteUrl(opts.targetDir, DEFAULT_REMOTE_NAME)
    : null;

  const warnings = [];
  const generatedSkeletonFiles = [];
  if (!hasGitignore) generatedSkeletonFiles.push(".gitignore");
  if (!hasAgentsMd) generatedSkeletonFiles.push("AGENTS.md");

  // Compute remote action
  let remotePlan = { status: "skipped", name: DEFAULT_REMOTE_NAME, url: existingRemoteUrl };
  if (opts.remote) {
    if (!existingRemoteUrl) {
      remotePlan = { status: "add", name: DEFAULT_REMOTE_NAME, url: opts.remote };
    } else if (existingRemoteUrl === opts.remote) {
      remotePlan = { status: "unchanged", name: DEFAULT_REMOTE_NAME, url: existingRemoteUrl };
    } else {
      remotePlan = { status: "preserved", name: DEFAULT_REMOTE_NAME, url: existingRemoteUrl };
      warnings.push(
        `Preserved existing git remote "${DEFAULT_REMOTE_NAME}" (${existingRemoteUrl}); requested URL (${opts.remote}) was not applied.`
      );
    }
  }

  // Compute commit action
  let commitPlan = { status: "skipped", files: [] };
  if (opts.noCommit) {
    commitPlan = { status: "skipped-by-flag", files: [] };
  } else if (hasHistory) {
    commitPlan = { status: "skipped-existing-history", files: [] };
  } else if (generatedSkeletonFiles.length === 0) {
    commitPlan = { status: "skipped-no-new-skeleton-files", files: [] };
  } else {
    commitPlan = { status: "commit", files: [...generatedSkeletonFiles] };
  }

  // Dry-run returns before any filesystem mutations
  if (opts.dryRun) {
    return {
      exitCode: EXIT_OK,
      result: {
        ok: true,
        dryRun: true,
        targetDir: opts.targetDir,
        gitIdentity: identityInfo,
        changes: {
          gitRepo: {
            path: gitMarkerPath,
            status: isExistingGitRepo ? "unchanged" : "would-init",
            branch: isExistingGitRepo ? existingBranch : DEFAULT_BRANCH,
          },
          gitignore: {
            path: gitignorePath,
            status: hasGitignore ? "unchanged" : "would-create",
          },
          agentsMd: {
            path: agentsMdPath,
            status: hasAgentsMd ? "unchanged" : "would-create",
          },
          agentsSkillsDir: {
            path: agentsSkillsDir,
            status: hasAgentsSkillsDir ? "unchanged" : "would-create",
          },
          remote: {
            name: remotePlan.name,
            url: remotePlan.url,
            status: remotePlan.status === "add" ? "would-add" : remotePlan.status,
          },
          initialCommit: {
            status: commitPlan.status === "commit" ? "would-commit" : commitPlan.status,
            files: commitPlan.files,
            commitHash: null,
          },
        },
        warnings,
        nextSteps: [],
      },
    };
  }

  // Apply changes
  try {
    if (!targetExists) {
      fs.mkdirSync(opts.targetDir, { recursive: true });
    }

    // Step 3a: Git repo init
    let gitRepoStatus = "unchanged";
    if (!isExistingGitRepo) {
      const initResult = initGitRepo(opts.targetDir);
      if (!initResult.ok) {
        return {
          exitCode: EXIT_ERROR,
          result: {
            ok: false,
            dryRun: false,
            targetDir: opts.targetDir,
            gitIdentity: identityInfo,
            error: {
              code: "GIT_INIT_FAILED",
              message: `Failed to initialize git repository in ${opts.targetDir}.`,
              details: initResult.details,
            },
          },
        };
      }
      gitRepoStatus = "initialized";
    }
    const finalBranch = getCurrentBranch(opts.targetDir) || DEFAULT_BRANCH;

    // Step 3b: .gitignore
    let gitignoreStatus = "unchanged";
    if (!hasGitignore) {
      fs.writeFileSync(gitignorePath, UNIVERSAL_GITIGNORE, "utf8");
      gitignoreStatus = "created";
    }

    // Step 3c: optional --remote
    let remoteStatus = remotePlan.status;
    if (remotePlan.status === "add") {
      const addRes = runGit(["remote", "add", DEFAULT_REMOTE_NAME, opts.remote], opts.targetDir);
      if (addRes.error || addRes.status !== 0) {
        return {
          exitCode: EXIT_ERROR,
          result: {
            ok: false,
            dryRun: false,
            targetDir: opts.targetDir,
            gitIdentity: identityInfo,
            error: {
              code: "GIT_REMOTE_ADD_FAILED",
              message: `Failed to add git remote "${DEFAULT_REMOTE_NAME}".`,
              details: `${addRes.stderr}\n${addRes.stdout}`.trim() || addRes.error?.message,
            },
          },
        };
      }
      remoteStatus = "added";
    }

    // Step 4: Project-side Agent prerequisites
    let agentsMdStatus = "unchanged";
    if (!hasAgentsMd) {
      fs.writeFileSync(agentsMdPath, "", "utf8");
      agentsMdStatus = "created";
    }

    let agentsSkillsStatus = "unchanged";
    if (!hasAgentsSkillsDir) {
      fs.mkdirSync(agentsSkillsDir, { recursive: true });
      agentsSkillsStatus = "created";
    }

    // Step 5: Initial skeleton commit
    let commitStatus = commitPlan.status;
    let commitHash = null;
    if (commitPlan.status === "commit") {
      const addFiles = runGit(["add", "--", ...commitPlan.files], opts.targetDir);
      if (addFiles.error || addFiles.status !== 0) {
        return {
          exitCode: EXIT_ERROR,
          result: {
            ok: false,
            dryRun: false,
            targetDir: opts.targetDir,
            gitIdentity: identityInfo,
            error: {
              code: "GIT_ADD_FAILED",
              message: "Failed to stage skeleton files for initial commit.",
              details: `${addFiles.stderr}\n${addFiles.stdout}`.trim() || addFiles.error?.message,
            },
          },
        };
      }

      const commitRes = runGit(
        ["commit", "-m", INITIAL_COMMIT_MESSAGE, "--", ...commitPlan.files],
        opts.targetDir
      );
      if (commitRes.error || commitRes.status !== 0) {
        return {
          exitCode: EXIT_ERROR,
          result: {
            ok: false,
            dryRun: false,
            targetDir: opts.targetDir,
            gitIdentity: identityInfo,
            error: {
              code: "GIT_COMMIT_FAILED",
              message: "Failed to create initial skeleton commit.",
              details: `${commitRes.stderr}\n${commitRes.stdout}`.trim() || commitRes.error?.message,
            },
          },
        };
      }

      const revRes = runGit(["rev-parse", "HEAD"], opts.targetDir);
      commitHash = revRes.status === 0 ? revRes.stdout : null;
      commitStatus = "created";
    }

    return {
      exitCode: EXIT_OK,
      result: {
        ok: true,
        dryRun: false,
        targetDir: opts.targetDir,
        gitIdentity: identityInfo,
        changes: {
          gitRepo: {
            path: gitMarkerPath,
            status: gitRepoStatus,
            branch: finalBranch,
          },
          gitignore: {
            path: gitignorePath,
            status: gitignoreStatus,
          },
          agentsMd: {
            path: agentsMdPath,
            status: agentsMdStatus,
          },
          agentsSkillsDir: {
            path: agentsSkillsDir,
            status: agentsSkillsStatus,
          },
          remote: {
            name: remotePlan.name,
            url: remotePlan.url,
            status: remoteStatus,
          },
          initialCommit: {
            status: commitStatus,
            files: commitPlan.files,
            commitHash,
          },
        },
        warnings,
        nextSteps: [],
      },
    };
  } catch (err) {
    const perm = isPermissionError(err);
    return {
      exitCode: perm ? EXIT_PERMISSION_DENIED : EXIT_ERROR,
      result: {
        ok: false,
        dryRun: false,
        targetDir: opts.targetDir,
        gitIdentity: identityInfo,
        error: {
          code: perm ? "PERMISSION_DENIED" : "WRITE_FAILED",
          message: `Failed to initialize project skeleton: ${err.message}`,
        },
      },
    };
  }
}

// ---------------------------------------------------------------------------
// Output Formatting & Main
// ---------------------------------------------------------------------------

function emitResult(result, jsonMode) {
  if (jsonMode) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return;
  }

  if (!result.ok) {
    process.stderr.write(`[ERROR] (${result.error.code}) ${result.error.message}\n`);
    if (result.error.details) {
      process.stderr.write(`${result.error.details}\n`);
    }
    return;
  }

  const mode = result.dryRun ? "DRY-RUN" : "OK";
  process.stdout.write(`[${mode}] Project skeleton setup (${result.targetDir})\n`);
  if (result.gitIdentity) {
    process.stdout.write(
      `- git identity: ${result.gitIdentity.name} <${result.gitIdentity.email}>\n`
    );
  }
  const c = result.changes;
  process.stdout.write(`- git repo: ${c.gitRepo.status} (branch: ${c.gitRepo.branch})\n`);
  process.stdout.write(`- .gitignore: ${c.gitignore.status}\n`);
  process.stdout.write(`- AGENTS.md: ${c.agentsMd.status}\n`);
  process.stdout.write(`- .agents/skills/: ${c.agentsSkillsDir.status}\n`);
  if (c.remote.status !== "skipped") {
    process.stdout.write(
      `- remote (${c.remote.name}): ${c.remote.status} (${c.remote.url})\n`
    );
  }
  process.stdout.write(
    `- initial commit: ${c.initialCommit.status}` +
      (c.initialCommit.commitHash ? ` (${c.initialCommit.commitHash.slice(0, 7)})` : "") +
      "\n"
  );
  if (result.warnings.length > 0) {
    process.stdout.write("- warnings:\n");
    for (const w of result.warnings) {
      process.stdout.write(`    ! ${w}\n`);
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

  const { exitCode, result } = runSetupProjectSkeleton(opts);
  emitResult(result, opts.json);
  process.exit(exitCode);
}

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  main();
}
