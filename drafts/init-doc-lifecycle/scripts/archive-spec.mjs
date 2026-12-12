#!/usr/bin/env node
/**
 * Archive branch-local `.specs/` into the read-only orphan branch `meta/specs`
 * using a temporary git worktree in the OS temp directory, then remove `.specs/`
 * from the current development branch and commit.
 *
 * Zero external dependencies; requires Node.js 18+ and git.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const EXIT_OK = 0;
const EXIT_ERROR = 1;
const EXIT_INVALID_ARGS = 2;

function printHelp() {
  const text = `Usage: node scripts/archive-spec.mjs [options] [target-dir]

Archive branch-local .specs/ to the meta/specs orphan branch via a temporary
worktree, then remove .specs/ from the current development branch and commit.

Options:
  --dir, --name <name>     Override the target archive directory name in meta/specs
  --pr <number>            Optional PR number to record in commit metadata (e.g. 42 or #42)
  --dropped                Mark the archived spec as dropped (abandoned branch)
  --local-only, --no-push  Commit to local meta/specs without fetching or pushing to remote
  --remote <name>          Git remote name (default: origin)
  --specs-branch <name>    Orphan archive branch name (default: meta/specs)
  --specs-dir <dir>        Branch-local specs directory (default: .specs)
  --main-branch <name>     Protected trunk branch name (default: auto-detect main/master)
  --dry-run                Validate and print planned actions without modifying git state
  -h, --help               Show this help message
`;
  process.stdout.write(text);
}

function parseArgs(argv) {
  const opts = {
    dir: null,
    pr: null,
    dropped: false,
    localOnly: false,
    remote: "origin",
    specsBranch: "meta/specs",
    specsDir: ".specs",
    mainBranch: null,
    dryRun: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      opts.help = true;
    } else if (arg === "--dropped") {
      opts.dropped = true;
    } else if (arg === "--local-only" || arg === "--no-push") {
      opts.localOnly = true;
    } else if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg === "--dir" || arg === "--name") {
      if (i + 1 >= argv.length) return { error: `Missing value for ${arg}` };
      opts.dir = argv[++i];
    } else if (arg.startsWith("--dir=")) {
      opts.dir = arg.slice("--dir=".length);
    } else if (arg.startsWith("--name=")) {
      opts.dir = arg.slice("--name=".length);
    } else if (arg === "--pr") {
      if (i + 1 >= argv.length) return { error: "Missing value for --pr" };
      opts.pr = argv[++i];
    } else if (arg.startsWith("--pr=")) {
      opts.pr = arg.slice("--pr=".length);
    } else if (arg === "--remote") {
      if (i + 1 >= argv.length) return { error: "Missing value for --remote" };
      opts.remote = argv[++i];
    } else if (arg.startsWith("--remote=")) {
      opts.remote = arg.slice("--remote=".length);
    } else if (arg === "--specs-branch") {
      if (i + 1 >= argv.length) return { error: "Missing value for --specs-branch" };
      opts.specsBranch = argv[++i];
    } else if (arg.startsWith("--specs-branch=")) {
      opts.specsBranch = arg.slice("--specs-branch=".length);
    } else if (arg === "--specs-dir") {
      if (i + 1 >= argv.length) return { error: "Missing value for --specs-dir" };
      opts.specsDir = argv[++i];
    } else if (arg.startsWith("--specs-dir=")) {
      opts.specsDir = arg.slice("--specs-dir=".length);
    } else if (arg === "--main-branch") {
      if (i + 1 >= argv.length) return { error: "Missing value for --main-branch" };
      opts.mainBranch = argv[++i];
    } else if (arg.startsWith("--main-branch=")) {
      opts.mainBranch = arg.slice("--main-branch=".length);
    } else if (arg.startsWith("-")) {
      return { error: `Unknown option: ${arg}` };
    } else if (!opts.dir) {
      opts.dir = arg;
    } else {
      return { error: `Unexpected positional argument: ${arg}` };
    }
  }

  if (opts.pr !== null) {
    const cleaned = opts.pr.replace(/^#/, "").trim();
    if (!/^\d+$/.test(cleaned)) {
      return { error: `Invalid --pr value "${opts.pr}": expected a positive integer` };
    }
    opts.pr = cleaned;
  }

  return { opts };
}

function runGit(args, cwd, { allowFailure = false } = {}) {
  const result = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    windowsHide: true,
  });
  if (result.error) {
    throw new Error(`Failed to run git ${args.join(" ")}: ${result.error.message}`);
  }
  const stdout = (result.stdout || "").trim();
  const stderr = (result.stderr || "").trim();
  if (result.status !== 0 && !allowFailure) {
    const detail = stderr || stdout || `exit code ${result.status}`;
    throw new Error(`git ${args.join(" ")} failed: ${detail}`);
  }
  return {
    status: result.status ?? 1,
    stdout,
    stderr,
  };
}

function formatDateYYYYMMDD(date = new Date()) {
  const y = String(date.getFullYear());
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

function deriveTargetDirName(branchName) {
  const slug = branchName
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${formatDateYYYYMMDD()}-${slug || "spec"}`;
}

function validateTargetDirName(name) {
  if (!name || !name.trim()) {
    throw new Error("Target archive directory name must not be empty.");
  }
  if (name === "." || name === ".." || name.includes("..")) {
    throw new Error(`Invalid target directory name "${name}": path traversal is not allowed.`);
  }
  if (path.isAbsolute(name) || /[\\/]/.test(name)) {
    throw new Error(`Invalid target directory name "${name}": must be a single directory name without path separators.`);
  }
}

function hasAnyFile(dirPath) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === ".git") continue;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (hasAnyFile(full)) return true;
    } else {
      return true;
    }
  }
  return false;
}

function copyDirContents(srcDir, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === ".git") continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirContents(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function getProtectedBranches(repoRoot, remote, explicitMain) {
  const protectedSet = new Set(["main", "master"]);
  if (explicitMain) {
    protectedSet.add(explicitMain);
  }
  const sym = runGit(["symbolic-ref", "--short", `refs/remotes/${remote}/HEAD`], repoRoot, {
    allowFailure: true,
  });
  if (sym.status === 0 && sym.stdout) {
    const prefix = `${remote}/`;
    const name = sym.stdout.startsWith(prefix) ? sym.stdout.slice(prefix.length) : sym.stdout;
    if (name) protectedSet.add(name);
  }
  return protectedSet;
}

function refExists(repoRoot, ref) {
  const res = runGit(["show-ref", "--verify", "--quiet", ref], repoRoot, { allowFailure: true });
  return res.status === 0;
}

function remoteExists(repoRoot, remote) {
  const res = runGit(["remote", "get-url", remote], repoRoot, { allowFailure: true });
  return res.status === 0;
}

function buildArchiveCommitMessage({ targetDir, branch, pr, dropped }) {
  const subject = dropped
    ? `archive(${targetDir}): archive dropped .specs from ${branch}`
    : `archive(${targetDir}): archive .specs from ${branch}`;
  const lines = [`Source-Branch: ${branch}`];
  if (pr) {
    lines.push(`PR: #${pr}`);
  }
  if (dropped) {
    lines.push("Status: dropped");
  }
  return `${subject}\n\n${lines.join("\n")}`;
}

function ensureSpecsBranchReady(repoRoot, { specsBranch, remote, localOnly }) {
  const localRef = `refs/heads/${specsBranch}`;
  const remoteRef = `refs/remotes/${remote}/${specsBranch}`;
  const hasRemote = remoteExists(repoRoot, remote);

  if (!localOnly) {
    if (!hasRemote) {
      throw new Error(
        `Git remote "${remote}" does not exist. Configure the remote or pass --local-only for offline archiving.`
      );
    }
    const fetchRes = runGit(["fetch", remote, specsBranch], repoRoot, { allowFailure: true });
    if (fetchRes.status !== 0 && !refExists(repoRoot, localRef)) {
      throw new Error(
        `Failed to fetch "${specsBranch}" from "${remote}": ${fetchRes.stderr || fetchRes.stdout}. Ensure "${specsBranch}" exists on the remote or pass --local-only.`
      );
    }
  }

  const hasLocal = refExists(repoRoot, localRef);
  const hasRemoteRef = refExists(repoRoot, remoteRef);

  if (!hasLocal && hasRemoteRef) {
    runGit(["branch", specsBranch, `${remote}/${specsBranch}`], repoRoot);
  } else if (!hasLocal && !hasRemoteRef) {
    throw new Error(
      `Archive branch "${specsBranch}" does not exist locally or on "${remote}". Initialize "${specsBranch}" first.`
    );
  } else if (!localOnly && hasLocal && hasRemoteRef) {
    const isAncestor = runGit(["merge-base", "--is-ancestor", localRef, remoteRef], repoRoot, {
      allowFailure: true,
    });
    if (isAncestor.status === 0) {
      const remoteSha = runGit(["rev-parse", remoteRef], repoRoot).stdout;
      const localSha = runGit(["rev-parse", localRef], repoRoot).stdout;
      if (remoteSha !== localSha) {
        runGit(["update-ref", localRef, remoteSha, localSha], repoRoot);
      }
    }
  }

  return runGit(["rev-parse", localRef], repoRoot).stdout;
}

function main() {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.error) {
    process.stderr.write(`Error: ${parsed.error}\n`);
    process.exit(EXIT_INVALID_ARGS);
  }
  const { opts } = parsed;
  if (opts.help) {
    printHelp();
    process.exit(EXIT_OK);
  }

  const cwd = process.cwd();
  const topRes = runGit(["rev-parse", "--show-toplevel"], cwd, { allowFailure: true });
  if (topRes.status !== 0 || !topRes.stdout) {
    throw new Error("Current directory is not inside a git repository.");
  }
  const repoRoot = topRes.stdout;

  // 1. Validate current branch
  const branchRes = runGit(["symbolic-ref", "--quiet", "--short", "HEAD"], repoRoot, {
    allowFailure: true,
  });
  if (branchRes.status !== 0 || !branchRes.stdout) {
    throw new Error("Refusing to run on detached HEAD. Switch to a development branch first.");
  }
  const currentBranch = branchRes.stdout;

  const protectedBranches = getProtectedBranches(repoRoot, opts.remote, opts.mainBranch);
  if (protectedBranches.has(currentBranch)) {
    throw new Error(
      `Refusing to archive from protected trunk branch "${currentBranch}". Switch to a development branch (e.g. feat/* or fix/*).`
    );
  }
  if (currentBranch === opts.specsBranch) {
    throw new Error(`Refusing to archive from archive branch "${opts.specsBranch}" itself.`);
  }

  // 2. Validate clean working tree & index
  const statusRes = runGit(["status", "--porcelain"], repoRoot);
  if (statusRes.stdout.length > 0) {
    throw new Error(
      "Working tree or staging area has uncommitted changes. Commit or stash all changes before archiving."
    );
  }

  // 3. Validate .specs directory exists and is non-empty
  const specsPath = path.join(repoRoot, opts.specsDir);
  if (!fs.existsSync(specsPath) || !fs.statSync(specsPath).isDirectory()) {
    throw new Error(`Specs directory "${opts.specsDir}" does not exist in "${repoRoot}".`);
  }
  if (!hasAnyFile(specsPath)) {
    throw new Error(`Specs directory "${opts.specsDir}" is empty; nothing to archive.`);
  }

  // 4. Determine & validate target directory name
  const targetDir = opts.dir ? opts.dir.trim() : deriveTargetDirName(currentBranch);
  validateTargetDirName(targetDir);

  const archiveCommitMsg = buildArchiveCommitMessage({
    targetDir,
    branch: currentBranch,
    pr: opts.pr,
    dropped: opts.dropped,
  });

  if (opts.dryRun) {
    process.stdout.write(
      [
        `[dry-run] Source branch: ${currentBranch}`,
        `[dry-run] Specs dir: ${opts.specsDir}`,
        `[dry-run] Target archive: ${opts.specsBranch}/${targetDir}`,
        `[dry-run] Push mode: ${opts.localOnly ? "local-only" : `push to ${opts.remote}/${opts.specsBranch}`}`,
        `[dry-run] Archive commit message:\n${archiveCommitMsg}`,
      ].join("\n") + "\n"
    );
    process.exit(EXIT_OK);
  }

  // 5. Ensure meta/specs branch is available locally and synced
  const prevSpecsSha = ensureSpecsBranchReady(repoRoot, {
    specsBranch: opts.specsBranch,
    remote: opts.remote,
    localOnly: opts.localOnly,
  });

  // 6. Archive via temporary worktree in OS temp directory
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "archive-spec-"));
  const wtDir = path.join(tempRoot, "wt");
  let worktreeCreated = false;
  let archiveCommitted = false;
  let archiveCompleted = false;

  try {
    const addRes = runGit(["worktree", "add", wtDir, opts.specsBranch], repoRoot, {
      allowFailure: true,
    });
    if (addRes.status !== 0) {
      throw new Error(
        `Failed to create temporary worktree for "${opts.specsBranch}": ${addRes.stderr || addRes.stdout}`
      );
    }
    worktreeCreated = true;

    const destDir = path.join(wtDir, targetDir);
    if (fs.existsSync(destDir)) {
      throw new Error(
        `Target archive directory "${targetDir}" already exists in "${opts.specsBranch}". Use --dir <name> to choose a different name.`
      );
    }

    copyDirContents(specsPath, destDir);

    runGit(["add", "-A", "--", targetDir], wtDir);
    runGit(["commit", "-m", archiveCommitMsg], wtDir);
    archiveCommitted = true;

    if (!opts.localOnly) {
      runGit(["push", opts.remote, opts.specsBranch], wtDir);
    }

    archiveCompleted = true;
  } finally {
    if (worktreeCreated) {
      runGit(["worktree", "remove", "--force", wtDir], repoRoot, { allowFailure: true });
    }
    fs.rmSync(tempRoot, { recursive: true, force: true });
    runGit(["worktree", "prune"], repoRoot, { allowFailure: true });

    // If local meta/specs commit succeeded but push failed, roll back local meta/specs ref
    // so the repository stays clean and retryable without leaving a stray local-only commit.
    if (archiveCommitted && !archiveCompleted) {
      runGit(["update-ref", `refs/heads/${opts.specsBranch}`, prevSpecsSha], repoRoot, {
        allowFailure: true,
      });
    }
  }

  // 7. Only after archive commit (and push if enabled) succeeded, remove .specs/ from current branch
  runGit(["rm", "-r", "--", opts.specsDir], repoRoot);
  const cleanupMsg = `chore(specs): remove ${opts.specsDir} after archiving to ${opts.specsBranch}/${targetDir}`;
  runGit(["commit", "-m", cleanupMsg], repoRoot);

  process.stdout.write(
    `Archived "${opts.specsDir}" to ${opts.specsBranch}/${targetDir}${
      opts.localOnly ? " (local-only)" : ` and pushed to ${opts.remote}/${opts.specsBranch}`
    }, then removed "${opts.specsDir}" from "${currentBranch}".\n`
  );
}

try {
  main();
} catch (err) {
  process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(EXIT_ERROR);
}
