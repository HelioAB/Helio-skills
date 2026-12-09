#!/usr/bin/env node
/**
 * Initialize or idempotently calibrate the branch-local `.specs/` + read-only
 * `meta/specs` orphan-branch archive workflow and dual-layer trunk guards.
 *
 * Zero external dependencies; requires Node.js 18+ and git.
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const EXIT_OK = 0;
const EXIT_ERROR = 1;
const EXIT_INVALID_ARGS = 2;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE_ARCHIVE_SCRIPT = path.resolve(__dirname, "archive-spec.mjs");

const HOOK_BLOCK_START = "# >>> init-project:specs-pre-commit-guard >>>";
const HOOK_BLOCK_END = "# <<< init-project:specs-pre-commit-guard <<<";

const AGENTS_BLOCK_START = "<!-- >>> init-project:spec-archive-workflow >>> -->";
const AGENTS_BLOCK_END = "<!-- <<< init-project:spec-archive-workflow <<< -->";

function printHelp() {
  const text = `Usage: node scripts/setup-spec-archive.mjs [options]

Initialize or calibrate the .specs/ + meta/specs archive workflow and dual-layer
trunk guards (GitHub Actions PR guard, local .githooks/pre-commit, and Squash Merge).

Options:
  --repo, --cwd <dir>      Target git repository path (default: current directory)
  --remote <name>          Git remote name (default: origin)
  --main-branch <name>     Protected trunk branch name (default: auto-detect or main)
  --specs-branch <name>    Orphan archive branch name (default: meta/specs)
  --workflow-file <name>   Workflow filename under .github/workflows/ (default: specs-guard.yml)
  --offline, --skip-github Skip remote push/API calls and emit manual follow-up steps
  --no-agents              Do not modify AGENTS.md
  --dry-run                Preview planned actions without writing files or git config
  --json                   Output machine-readable JSON report
  -h, --help               Show this help message
`;
  process.stdout.write(text);
}

function parseArgs(argv) {
  const opts = {
    repo: process.cwd(),
    remote: "origin",
    mainBranch: null,
    specsBranch: "meta/specs",
    workflowFile: "specs-guard.yml",
    offline: false,
    noAgents: false,
    dryRun: false,
    json: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      opts.help = true;
    } else if (arg === "--offline" || arg === "--skip-github") {
      opts.offline = true;
    } else if (arg === "--no-agents") {
      opts.noAgents = true;
    } else if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg === "--json") {
      opts.json = true;
    } else if (arg === "--repo" || arg === "--cwd") {
      if (i + 1 >= argv.length) return { error: `Missing value for ${arg}` };
      opts.repo = path.resolve(argv[++i]);
    } else if (arg.startsWith("--repo=")) {
      opts.repo = path.resolve(arg.slice("--repo=".length));
    } else if (arg.startsWith("--cwd=")) {
      opts.repo = path.resolve(arg.slice("--cwd=".length));
    } else if (arg === "--remote") {
      if (i + 1 >= argv.length) return { error: "Missing value for --remote" };
      opts.remote = argv[++i];
    } else if (arg.startsWith("--remote=")) {
      opts.remote = arg.slice("--remote=".length);
    } else if (arg === "--main-branch") {
      if (i + 1 >= argv.length) return { error: "Missing value for --main-branch" };
      opts.mainBranch = argv[++i];
    } else if (arg.startsWith("--main-branch=")) {
      opts.mainBranch = arg.slice("--main-branch=".length);
    } else if (arg === "--specs-branch") {
      if (i + 1 >= argv.length) return { error: "Missing value for --specs-branch" };
      opts.specsBranch = argv[++i];
    } else if (arg.startsWith("--specs-branch=")) {
      opts.specsBranch = arg.slice("--specs-branch=".length);
    } else if (arg === "--workflow-file") {
      if (i + 1 >= argv.length) return { error: "Missing value for --workflow-file" };
      opts.workflowFile = argv[++i];
    } else if (arg.startsWith("--workflow-file=")) {
      opts.workflowFile = arg.slice("--workflow-file=".length);
    } else {
      return { error: `Unknown argument: ${arg}` };
    }
  }

  return { opts };
}

function runCmd(cmd, args, cwd, { input = undefined, allowFailure = false } = {}) {
  const res = spawnSync(cmd, args, {
    cwd,
    input,
    encoding: "utf8",
    windowsHide: true,
  });
  if (res.error) {
    if (allowFailure) {
      return { status: 1, stdout: "", stderr: res.error.message, notFound: res.error.code === "ENOENT" };
    }
    throw new Error(`Failed to execute ${cmd} ${args.join(" ")}: ${res.error.message}`);
  }
  const stdout = (res.stdout || "").trim();
  const stderr = (res.stderr || "").trim();
  if (res.status !== 0 && !allowFailure) {
    throw new Error(`${cmd} ${args.join(" ")} failed: ${stderr || stdout || `exit code ${res.status}`}`);
  }
  return { status: res.status ?? 1, stdout, stderr, notFound: false };
}

function runGit(args, cwd, options = {}) {
  return runCmd("git", args, cwd, options);
}

function detectMainBranch(repoRoot, remote, explicit) {
  if (explicit) return explicit;
  const sym = runGit(["symbolic-ref", "--short", `refs/remotes/${remote}/HEAD`], repoRoot, {
    allowFailure: true,
  });
  if (sym.status === 0 && sym.stdout) {
    const prefix = `${remote}/`;
    const name = sym.stdout.startsWith(prefix) ? sym.stdout.slice(prefix.length) : sym.stdout;
    if (name) return name;
  }
  for (const candidate of ["main", "master"]) {
    const ref = runGit(["show-ref", "--verify", "--quiet", `refs/heads/${candidate}`], repoRoot, {
      allowFailure: true,
    });
    if (ref.status === 0) return candidate;
  }
  return "main";
}

function refExists(repoRoot, ref) {
  return runGit(["show-ref", "--verify", "--quiet", ref], repoRoot, { allowFailure: true }).status === 0;
}

function getRemoteUrl(repoRoot, remote) {
  const res = runGit(["remote", "get-url", remote], repoRoot, { allowFailure: true });
  return res.status === 0 ? res.stdout : null;
}

function parseGitHubRepoSlug(remoteUrl) {
  if (!remoteUrl) return null;
  // Supports https://github.com/owner/repo(.git) and git@github.com:owner/repo(.git)
  const httpsMatch = remoteUrl.match(/^https?:\/\/github\.com\/([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i);
  if (httpsMatch) return `${httpsMatch[1]}/${httpsMatch[2]}`;
  const sshMatch = remoteUrl.match(/^(?:ssh:\/\/)?git@github\.com[:/]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i);
  if (sshMatch) return `${sshMatch[1]}/${sshMatch[2]}`;
  return null;
}

function ensureSpecsOrphanBranch(repoRoot, { specsBranch, remote, offline, dryRun }, report) {
  const localRef = `refs/heads/${specsBranch}`;
  const remoteRef = `refs/remotes/${remote}/${specsBranch}`;
  const remoteUrl = getRemoteUrl(repoRoot, remote);

  if (!offline && remoteUrl) {
    runGit(["fetch", remote, specsBranch], repoRoot, { allowFailure: true });
  }

  const hasLocal = refExists(repoRoot, localRef);
  const hasRemote = refExists(repoRoot, remoteRef);

  if (hasLocal) {
    report.changes.push({ item: `branch:${specsBranch}`, status: "unchanged", detail: "existing local branch preserved" });
  } else if (hasRemote) {
    if (!dryRun) {
      runGit(["branch", specsBranch, `${remote}/${specsBranch}`], repoRoot);
    }
    report.changes.push({
      item: `branch:${specsBranch}`,
      status: dryRun ? "planned" : "updated",
      detail: `created local tracking branch from ${remote}/${specsBranch}`,
    });
  } else {
    if (!dryRun) {
      const readmeBody =
        `# Archived Specs (${specsBranch})\n\n` +
        `Read-only archive of branch-local \`.specs/\` directories. ` +
        `Use \`node scripts/archive-spec.mjs\` from a development branch to append new archives.\n`;
      const blobSha = runGit(["hash-object", "-w", "--stdin"], repoRoot, { input: readmeBody }).stdout;
      const treeEntry = `100644 blob ${blobSha}\tREADME.md\n`;
      const treeSha = runGit(["mktree"], repoRoot, { input: treeEntry }).stdout;
      const commitSha = runGit(
        ["commit-tree", treeSha, "-m", `chore: initialize read-only ${specsBranch} orphan branch`],
        repoRoot
      ).stdout;
      runGit(["update-ref", localRef, commitSha], repoRoot);
    }
    report.changes.push({
      item: `branch:${specsBranch}`,
      status: dryRun ? "planned" : "created",
      detail: "initialized new orphan branch with README.md",
    });
  }

  if (!offline && remoteUrl && !hasRemote) {
    if (!dryRun) {
      const pushRes = runGit(["push", remote, specsBranch], repoRoot, { allowFailure: true });
      if (pushRes.status === 0) {
        report.changes.push({
          item: `remote:${remote}/${specsBranch}`,
          status: "pushed",
          detail: `pushed ${specsBranch} to ${remote}`,
        });
      } else {
        report.warnings.push(`Failed to push ${specsBranch} to ${remote}: ${pushRes.stderr || pushRes.stdout}`);
        report.manualSteps.push(`Push archive branch manually when online: git push ${remote} ${specsBranch}`);
      }
    } else {
      report.changes.push({
        item: `remote:${remote}/${specsBranch}`,
        status: "planned",
        detail: `would push ${specsBranch} to ${remote}`,
      });
    }
  } else if (offline && remoteUrl && !hasRemote) {
    report.manualSteps.push(`Push archive branch manually when online: git push ${remote} ${specsBranch}`);
  }
}

function writeFileIfChanged(filePath, content, { dryRun, mode } = {}) {
  const existed = fs.existsSync(filePath);
  const current = existed ? fs.readFileSync(filePath, "utf8") : null;
  if (current === content) {
    return "unchanged";
  }
  if (!dryRun) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content, { encoding: "utf8", mode });
    if (mode !== undefined) {
      try {
        fs.chmodSync(filePath, mode);
      } catch {
        // Ignore chmod limitations on Windows filesystems
      }
    }
  }
  if (dryRun) return existed ? "planned-update" : "planned-create";
  return existed ? "updated" : "created";
}

function buildWorkflowContent(mainBranch) {
  return `name: Guard .specs on ${mainBranch}

on:
  pull_request:
    branches:
      - ${mainBranch}

jobs:
  forbid-specs-dir:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout PR head
        uses: actions/checkout@v4
        with:
          fetch-depth: 0

      - name: Ensure .specs/ is not present or introduced in PR targeting ${mainBranch}
        run: |
          found=""
          if git ls-tree -r --name-only HEAD -- .specs | grep -q .; then
            found="head-tree"
          fi
          if git rev-parse --verify "origin/\${{ github.base_ref }}" >/dev/null 2>&1; then
            if git diff --name-only "origin/\${{ github.base_ref }}...HEAD" -- .specs | grep -q .; then
              found="\${found:+\${found},}pr-diff"
            fi
          fi
          if [ -n "$found" ]; then
            echo "::error::Found .specs/ in PR targeting ${mainBranch} ($found). Run 'node scripts/archive-spec.mjs' to archive and remove .specs/ before merging."
            exit 1
          fi
          echo "OK: no .specs/ files detected."
`;
}

function buildPreCommitGuardBlock(mainBranch) {
  return [
    HOOK_BLOCK_START,
    `_specs_guard_branch=$(git symbolic-ref --quiet --short HEAD 2>/dev/null || true)`,
    `if [ "$_specs_guard_branch" = "${mainBranch}" ]; then`,
    `  if git diff --cached --name-only --diff-filter=ACMR -- .specs | grep -q .; then`,
    `    echo "pre-commit: refusing to commit .specs/ directly to ${mainBranch}. Develop on a feature branch and run 'node scripts/archive-spec.mjs' before merging." >&2`,
    `    exit 1`,
    `  fi`,
    `fi`,
    HOOK_BLOCK_END,
  ].join("\n");
}

function upsertManagedBlock(existingContent, startMarker, endMarker, blockText, { headerIfNew = "" } = {}) {
  const normalized = existingContent === null ? null : existingContent.replace(/\r\n/g, "\n");
  if (normalized === null || normalized.trim() === "") {
    return `${headerIfNew}${blockText}\n`;
  }
  const startIdx = normalized.indexOf(startMarker);
  const endIdx = normalized.indexOf(endMarker);
  if (startIdx !== -1 && endIdx !== -1 && endIdx >= startIdx) {
    const before = normalized.slice(0, startIdx);
    const after = normalized.slice(endIdx + endMarker.length);
    return `${before}${blockText}${after}`.replace(/\n*$/, "\n");
  }
  const sep = normalized.endsWith("\n") ? "\n" : "\n\n";
  return `${normalized}${sep}${blockText}\n`;
}

function configurePreCommitHook(repoRoot, { mainBranch, dryRun }, report) {
  const hookPath = path.join(repoRoot, ".githooks", "pre-commit");
  const existing = fs.existsSync(hookPath) ? fs.readFileSync(hookPath, "utf8") : null;
  const block = buildPreCommitGuardBlock(mainBranch);
  const nextContent = upsertManagedBlock(existing, HOOK_BLOCK_START, HOOK_BLOCK_END, block, {
    headerIfNew: "#!/bin/sh\n",
  });
  const fileStatus = writeFileIfChanged(hookPath, nextContent, { dryRun, mode: 0o755 });
  report.changes.push({ item: ".githooks/pre-commit", status: fileStatus });

  const currentHooksPath = runGit(["config", "--local", "--get", "core.hooksPath"], repoRoot, {
    allowFailure: true,
  });
  if (currentHooksPath.status === 0 && currentHooksPath.stdout === ".githooks") {
    report.changes.push({ item: "git:core.hooksPath", status: "unchanged", detail: ".githooks" });
  } else {
    if (!dryRun) {
      runGit(["config", "--local", "core.hooksPath", ".githooks"], repoRoot);
    }
    report.changes.push({
      item: "git:core.hooksPath",
      status: dryRun ? "planned" : "updated",
      detail: ".githooks",
    });
  }
}

function updateGitignore(repoRoot, { dryRun }, report) {
  const gitignorePath = path.join(repoRoot, ".gitignore");
  if (!fs.existsSync(gitignorePath)) {
    report.changes.push({
      item: ".gitignore",
      status: "unchanged",
      detail: "not present; .specs/ is tracked by default",
    });
    return;
  }
  const raw = fs.readFileSync(gitignorePath, "utf8");
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const lines = raw.split(/\r?\n/);
  const filtered = lines.filter((line) => {
    const trimmed = line.trim();
    return trimmed !== ".specs" && trimmed !== ".specs/" && trimmed !== "/.specs" && trimmed !== "/.specs/";
  });
  if (filtered.length === lines.length) {
    report.changes.push({
      item: ".gitignore",
      status: "unchanged",
      detail: ".specs/ is already trackable",
    });
    return;
  }
  const next = filtered.join(eol);
  const status = writeFileIfChanged(gitignorePath, next, { dryRun });
  report.changes.push({
    item: ".gitignore",
    status,
    detail: "removed .specs/ ignore rules so branch-local specs can be tracked",
  });
}

function updateAgentsDoc(repoRoot, { mainBranch, specsBranch, dryRun, noAgents }, report) {
  if (noAgents) {
    report.changes.push({ item: "AGENTS.md", status: "skipped", detail: "--no-agents specified" });
    return;
  }
  const agentsPath = path.join(repoRoot, "AGENTS.md");
  if (!fs.existsSync(agentsPath)) {
    report.changes.push({
      item: "AGENTS.md",
      status: "unchanged",
      detail: "AGENTS.md not found; skipped automatic creation",
    });
    return;
  }

  const raw = fs.readFileSync(agentsPath, "utf8");
  const hasManagedBlock = raw.includes(AGENTS_BLOCK_START) && raw.includes(AGENTS_BLOCK_END);
  if (!hasManagedBlock && raw.includes("scripts/archive-spec.mjs")) {
    report.changes.push({
      item: "AGENTS.md",
      status: "unchanged",
      detail: "already documents scripts/archive-spec.mjs",
    });
    return;
  }

  const block = [
    AGENTS_BLOCK_START,
    "## Spec 归档工作流",
    "",
    `- 开发分支（\`feat/*\` / \`fix/*\`）内的过程文档（Spec、research、prototype）统一放在 \`.specs/\` 随代码演进。`,
    `- 合入 \`${mainBranch}\` 前，在开发分支执行 \`node scripts/archive-spec.mjs\` 将 \`.specs/\` 一次性归档到只读孤儿分支 \`${specsBranch}\` 并从当前分支删除，再通过 Squash Merge 合入 \`${mainBranch}\`。`,
    `- 双层门禁：本地 \`.githooks/pre-commit\` 禁止直接在 \`${mainBranch}\` 提交 \`.specs/\`，GitHub Actions 阻断仍含 \`.specs/\` 的 PR。`,
    AGENTS_BLOCK_END,
  ].join("\n");

  const next = upsertManagedBlock(raw, AGENTS_BLOCK_START, AGENTS_BLOCK_END, block);
  const status = writeFileIfChanged(agentsPath, next, { dryRun });
  report.changes.push({ item: "AGENTS.md", status });
}

function configureGitHubSquashOnly(repoRoot, { remote, offline, dryRun }, report) {
  const manualHint =
    "Configure GitHub repository Settings -> General -> Pull Requests: enable ONLY 'Allow squash merging' and disable 'Allow merge commits' and 'Allow rebase merging'.";

  const remoteUrl = getRemoteUrl(repoRoot, remote);
  const slug = parseGitHubRepoSlug(remoteUrl);

  if (offline) {
    report.warnings.push("Offline mode enabled: skipped GitHub Squash-Merge-only repository configuration.");
    report.manualSteps.push(manualHint);
    return;
  }

  if (!slug) {
    report.warnings.push(
      `Remote "${remote}" (${remoteUrl || "none"}) is not a GitHub repository URL; skipped Squash-Merge-only configuration.`
    );
    report.manualSteps.push(manualHint);
    return;
  }

  const ghVersion = runCmd("gh", ["--version"], repoRoot, { allowFailure: true });
  if (ghVersion.status !== 0) {
    report.warnings.push("GitHub CLI (gh) is unavailable; skipped Squash-Merge-only repository configuration.");
    report.manualSteps.push(manualHint);
    return;
  }

  if (dryRun) {
    report.changes.push({
      item: `github:${slug}:squash-only`,
      status: "planned",
      detail: "would enforce allow_squash_merge=true, allow_merge_commit=false, allow_rebase_merge=false",
    });
    return;
  }

  const patchRes = runCmd(
    "gh",
    [
      "api",
      "-X",
      "PATCH",
      `repos/${slug}`,
      "-F",
      "allow_squash_merge=true",
      "-F",
      "allow_merge_commit=false",
      "-F",
      "allow_rebase_merge=false",
    ],
    repoRoot,
    { allowFailure: true }
  );

  if (patchRes.status === 0) {
    report.changes.push({
      item: `github:${slug}:squash-only`,
      status: "updated",
      detail: "enforced Squash-Merge-only policy via gh api",
    });
  } else {
    report.warnings.push(
      `Unable to configure GitHub Squash-Merge-only via gh api for ${slug}: ${patchRes.stderr || patchRes.stdout}`
    );
    report.manualSteps.push(manualHint);
  }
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

  if (!fs.existsSync(TEMPLATE_ARCHIVE_SCRIPT)) {
    throw new Error(`Template archive script not found at ${TEMPLATE_ARCHIVE_SCRIPT}`);
  }

  const topRes = runGit(["rev-parse", "--show-toplevel"], opts.repo, { allowFailure: true });
  if (topRes.status !== 0 || !topRes.stdout) {
    throw new Error(`Target directory "${opts.repo}" is not inside a git repository.`);
  }
  const repoRoot = topRes.stdout;
  const mainBranch = detectMainBranch(repoRoot, opts.remote, opts.mainBranch);

  const report = {
    ok: true,
    repoRoot,
    mainBranch,
    specsBranch: opts.specsBranch,
    dryRun: opts.dryRun,
    changes: [],
    warnings: [],
    manualSteps: [],
  };

  // 1. Initialize or preserve meta/specs orphan branch
  ensureSpecsOrphanBranch(
    repoRoot,
    { specsBranch: opts.specsBranch, remote: opts.remote, offline: opts.offline, dryRun: opts.dryRun },
    report
  );

  // 2. Copy archive-spec.mjs template to target project's scripts/archive-spec.mjs
  const templateContent = fs.readFileSync(TEMPLATE_ARCHIVE_SCRIPT, "utf8");
  const targetArchiveScript = path.join(repoRoot, "scripts", "archive-spec.mjs");
  const archiveScriptStatus = writeFileIfChanged(targetArchiveScript, templateContent, {
    dryRun: opts.dryRun,
    mode: 0o755,
  });
  report.changes.push({ item: "scripts/archive-spec.mjs", status: archiveScriptStatus });

  // 3. Generate GitHub Actions PR guard workflow
  const workflowRel = path.posix.join(".github", "workflows", opts.workflowFile);
  const workflowPath = path.join(repoRoot, ".github", "workflows", opts.workflowFile);
  const workflowStatus = writeFileIfChanged(workflowPath, buildWorkflowContent(mainBranch), {
    dryRun: opts.dryRun,
  });
  report.changes.push({ item: workflowRel, status: workflowStatus });

  // 4. Configure .githooks/pre-commit & enable core.hooksPath .githooks
  configurePreCommitHook(repoRoot, { mainBranch, dryRun: opts.dryRun }, report);

  // 5. Configure GitHub Squash-Merge-only (gracefully degrades if offline / no gh / no permission)
  configureGitHubSquashOnly(repoRoot, { remote: opts.remote, offline: opts.offline, dryRun: opts.dryRun }, report);

  // 6. Update .gitignore and AGENTS.md
  updateGitignore(repoRoot, { dryRun: opts.dryRun }, report);
  updateAgentsDoc(
    repoRoot,
    { mainBranch, specsBranch: opts.specsBranch, dryRun: opts.dryRun, noAgents: opts.noAgents },
    report
  );

  if (opts.json) {
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  } else {
    process.stdout.write(`Spec archive setup ${opts.dryRun ? "(dry-run) " : ""}completed for ${repoRoot}:\n`);
    for (const c of report.changes) {
      process.stdout.write(`  - ${c.item}: ${c.status}${c.detail ? ` (${c.detail})` : ""}\n`);
    }
    if (report.warnings.length > 0) {
      process.stdout.write("Warnings:\n");
      for (const w of report.warnings) {
        process.stdout.write(`  ! ${w}\n`);
      }
    }
    if (report.manualSteps.length > 0) {
      process.stdout.write("Manual follow-up steps:\n");
      for (const s of report.manualSteps) {
        process.stdout.write(`  * ${s}\n`);
      }
    }
  }
}

try {
  main();
} catch (err) {
  process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(EXIT_ERROR);
}
