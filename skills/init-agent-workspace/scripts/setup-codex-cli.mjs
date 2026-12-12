#!/usr/bin/env node
/**
 * Cross-platform (Windows / macOS / Linux) Codex CLI configuration setup script.
 * Zero external dependencies; requires Node.js 18+.
 *
 * Exit codes:
 *   0 - Success (updated or already up-to-date)
 *   1 - Execution or post-write verification failure (changes rolled back)
 *   2 - Invalid CLI arguments
 *   3 - Filesystem or command permission denied (e.g. sandbox restriction)
 *   4 - `codex` CLI executable not found in PATH (preflight failed, no files modified)
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const EXIT_OK = 0;
const EXIT_ERROR = 1;
const EXIT_INVALID_ARGS = 2;
const EXIT_PERMISSION_DENIED = 3;
const EXIT_CODEX_NOT_FOUND = 4;

const MANAGED_BLOCK_START = "# >>> init-agent-workspace:codex-dangerous-rules >>>";
const MANAGED_BLOCK_END = "# <<< init-agent-workspace:codex-dangerous-rules <<<";
const LEGACY_MANAGED_BLOCK_START = "# >>> init-project:codex-dangerous-rules >>>";
const LEGACY_MANAGED_BLOCK_END = "# <<< init-project:codex-dangerous-rules <<<";
const MANAGED_BLOCK_MARKERS = [
  { start: MANAGED_BLOCK_START, end: MANAGED_BLOCK_END, isLegacy: false },
  { start: LEGACY_MANAGED_BLOCK_START, end: LEGACY_MANAGED_BLOCK_END, isLegacy: true },
];

const TARGET_STATUS_LINE = [
  "model-with-reasoning",
  "context-used",
  "used-tokens",
  "current-dir",
];

const MANAGED_RULES = [
  {
    id: "rm-recursive-force",
    pattern: ["rm", ["-rf", "-fr", "-Rf"]],
    decision: "prompt",
    justification: "递归强制删除前需人工确认",
  },
  {
    id: "git-push-force",
    pattern: ["git", "push", ["-f", "--force", "--force-with-lease"]],
    decision: "prompt",
    justification: "强制推送前需人工确认",
  },
  {
    id: "git-reset-hard",
    pattern: ["git", "reset", "--hard"],
    decision: "prompt",
    justification: "硬重置工作区前需人工确认",
  },
  {
    id: "git-clean-force",
    pattern: ["git", "clean", ["-fd", "-fxd", "-fdx", "-df"]],
    decision: "prompt",
    justification: "清理未跟踪文件前需人工确认",
  },
];

// ---------------------------------------------------------------------------
// CLI Argument Parsing
// ---------------------------------------------------------------------------

function printHelp() {
  const text = `Usage: node scripts/setup-codex-cli.mjs [options]

Configure Codex CLI global config.toml (fill-missing-only) and dangerous-command approval rules.

Options:
  --json                         Output machine-readable JSON result
  --dry-run                      Preview planned changes without writing files
  --codex-home <dir>             Override CODEX_HOME (default: $CODEX_HOME or ~/.codex)
  --no-rules                     Skip configuring rules/default.rules
  --no-backup                    Do not create .bak-* files (in-memory rollback still applies)
  -h, --help                     Show this help message

Exit codes:
  0  Success (updated or already up-to-date)
  1  Execution or post-write verification failure (rolled back)
  2  Invalid CLI arguments
  3  Permission denied (e.g. restricted sandbox)
  4  codex CLI not found in PATH (no files modified)
`;
  process.stdout.write(text);
}

function parseArgs(argv) {
  const opts = {
    json: false,
    dryRun: false,
    codexHome: null,
    noRules: false,
    noBackup: false,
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
    } else if (arg === "--no-rules") {
      opts.noRules = true;
    } else if (arg === "--no-backup") {
      opts.noBackup = true;
    } else if (arg === "--codex-home") {
      if (i + 1 >= argv.length) {
        return { error: "Missing value for --codex-home" };
      }
      opts.codexHome = argv[++i];
    } else if (arg.startsWith("--codex-home=")) {
      opts.codexHome = arg.slice("--codex-home=".length);
      if (!opts.codexHome) {
        return { error: "Empty value for --codex-home" };
      }
    } else {
      return { error: `Unknown argument: ${arg}` };
    }
  }

  return { opts };
}

// ---------------------------------------------------------------------------
// Utility & Error Helpers
// ---------------------------------------------------------------------------

function isPermissionError(err) {
  if (!err) return false;
  if (err.code === "EACCES" || err.code === "EPERM") return true;
  const msg = String(err.message || err);
  return /os error 5|access is denied|permission denied|拒绝访问/i.test(msg);
}

function formatTimestamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-` +
    `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  );
}

function resolveCodexHome(override) {
  const raw = override || process.env.CODEX_HOME || path.join(os.homedir(), ".codex");
  return path.resolve(expandHome(raw));
}

function expandHome(filePath) {
  if (filePath === "~") return os.homedir();
  if (filePath.startsWith("~/") || filePath.startsWith("~\\")) {
    return path.join(os.homedir(), filePath.slice(2));
  }
  return filePath;
}

function detectEol(text) {
  if (text.includes("\r\n")) return "\r\n";
  if (text.includes("\n")) return "\n";
  return process.platform === "win32" ? "\r\n" : "\n";
}

function stripBom(text) {
  return text.startsWith("\uFEFF") ? text.slice(1) : text;
}

function splitLines(text) {
  return text.replace(/\r\n/g, "\n").split("\n");
}

function joinLines(lines, eol) {
  return lines.join(eol);
}

// ---------------------------------------------------------------------------
// Cross-platform Codex Executable Resolution & Invocation
// ---------------------------------------------------------------------------

function findCodexExecutable() {
  const pathEnv = process.env.PATH || "";
  const dirs = pathEnv.split(path.delimiter).filter(Boolean);

  if (process.platform === "win32") {
    const rawExts = (process.env.PATHEXT || ".COM;.EXE;.BAT;.CMD")
      .split(";")
      .map((e) => e.trim())
      .filter(Boolean);
    // Prioritize .exe over .cmd/.bat in the same directory to avoid unnecessary cmd.exe wrapping
    const exts = [
      ...rawExts.filter((e) => e.toLowerCase() === ".exe"),
      ...rawExts.filter((e) => e.toLowerCase() !== ".exe"),
    ];

    for (const dir of dirs) {
      for (const ext of exts) {
        const candidate = path.join(dir, `codex${ext}`);
        try {
          const stat = fs.statSync(candidate);
          if (stat.isFile()) return candidate;
        } catch {
          // continue searching
        }
      }
    }
    return null;
  }

  for (const dir of dirs) {
    const candidate = path.join(dir, "codex");
    try {
      const stat = fs.statSync(candidate);
      if (stat.isFile()) {
        fs.accessSync(candidate, fs.constants.X_OK);
        return candidate;
      }
    } catch {
      // continue searching
    }
  }
  return null;
}

function quoteCmdArg(arg) {
  if (/^[A-Za-z0-9_./:\\=-]+$/.test(arg)) return arg;
  return `"${arg.replace(/"/g, '""')}"`;
}

function runCodex(codexBin, args, envOverride = {}) {
  const env = { ...process.env, ...envOverride };
  const isWinBatch =
    process.platform === "win32" && /\.(cmd|bat)$/i.test(codexBin);

  if (isWinBatch) {
    const comspec = process.env.ComSpec || "cmd.exe";
    const cmdLine = `"${quoteCmdArg(codexBin)} ${args.map(quoteCmdArg).join(" ")}"`;
    return spawnSync(comspec, ["/d", "/s", "/c", cmdLine], {
      env,
      encoding: "utf8",
      windowsVerbatimArguments: true,
    });
  }

  return spawnSync(codexBin, args, {
    env,
    encoding: "utf8",
    shell: false,
  });
}

// ---------------------------------------------------------------------------
// Lightweight Structural TOML Scanner & Lossless Editor
// ---------------------------------------------------------------------------

/**
 * Scan TOML lines and track multi-line strings, brackets, braces, tables,
 * and key-value assignment spans accurately.
 */
function scanToml(lines) {
  const sections = [];
  let currentSection = {
    name: null, // null = top-level
    isArrayTable: false,
    headerLine: -1,
    startLine: 0,
    endLine: lines.length - 1,
    entries: [],
  };
  sections.push(currentSection);

  let inTripleDouble = false;
  let inTripleSingle = false;
  let bracketDepth = 0;
  let braceDepth = 0;
  let activeEntry = null;

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];
    const atTopExpression =
      !inTripleDouble && !inTripleSingle && bracketDepth === 0 && braceDepth === 0;

    if (atTopExpression && !activeEntry) {
      const trimmed = line.trim();
      if (trimmed.startsWith("[")) {
        const header = parseTableHeader(line);
        if (header) {
          currentSection.endLine = lineIdx - 1;
          currentSection = {
            name: header.name,
            isArrayTable: header.isArrayTable,
            headerLine: lineIdx,
            startLine: lineIdx,
            endLine: lines.length - 1,
            entries: [],
          };
          sections.push(currentSection);
          continue;
        }
      }

      const kv = parseKeyStart(line);
      if (kv) {
        activeEntry = {
          key: kv.key,
          startLine: lineIdx,
          endLine: lineIdx,
          rawValueLines: [kv.rawValuePart],
        };
        const state = advanceTomlState(kv.rawValuePart, {
          inTripleDouble,
          inTripleSingle,
          bracketDepth,
          braceDepth,
        });
        inTripleDouble = state.inTripleDouble;
        inTripleSingle = state.inTripleSingle;
        bracketDepth = state.bracketDepth;
        braceDepth = state.braceDepth;

        if (!inTripleDouble && !inTripleSingle && bracketDepth === 0 && braceDepth === 0) {
          currentSection.entries.push(activeEntry);
          activeEntry = null;
        }
        continue;
      }
    }

    if (activeEntry) {
      activeEntry.endLine = lineIdx;
      activeEntry.rawValueLines.push(line);
      const state = advanceTomlState(line, {
        inTripleDouble,
        inTripleSingle,
        bracketDepth,
        braceDepth,
      });
      inTripleDouble = state.inTripleDouble;
      inTripleSingle = state.inTripleSingle;
      bracketDepth = state.bracketDepth;
      braceDepth = state.braceDepth;

      if (!inTripleDouble && !inTripleSingle && bracketDepth === 0 && braceDepth === 0) {
        currentSection.entries.push(activeEntry);
        activeEntry = null;
      }
    }
  }

  if (activeEntry) {
    currentSection.entries.push(activeEntry);
  }

  return sections;
}

function advanceTomlState(text, state) {
  let { inTripleDouble, inTripleSingle, bracketDepth, braceDepth } = state;
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next3 = text.slice(i, i + 3);

    if (inTripleDouble) {
      if (ch === "\\") {
        i++;
        continue;
      }
      if (next3 === '"""') {
        inTripleDouble = false;
        i += 2;
      }
      continue;
    }

    if (inTripleSingle) {
      if (next3 === "'''") {
        inTripleSingle = false;
        i += 2;
      }
      continue;
    }

    if (inDouble) {
      if (ch === "\\") {
        i++;
        continue;
      }
      if (ch === '"') inDouble = false;
      continue;
    }

    if (inSingle) {
      if (ch === "'") inSingle = false;
      continue;
    }

    if (ch === "#") break; // rest of line is comment
    if (next3 === '"""') {
      inTripleDouble = true;
      i += 2;
    } else if (next3 === "'''") {
      inTripleSingle = true;
      i += 2;
    } else if (ch === '"') {
      inDouble = true;
    } else if (ch === "'") {
      inSingle = true;
    } else if (ch === "[") {
      bracketDepth++;
    } else if (ch === "]") {
      bracketDepth = Math.max(0, bracketDepth - 1);
    } else if (ch === "{") {
      braceDepth++;
    } else if (ch === "}") {
      braceDepth = Math.max(0, braceDepth - 1);
    }
  }

  return { inTripleDouble, inTripleSingle, bracketDepth, braceDepth };
}

function stripTomlInlineComment(line) {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inDouble) {
      if (ch === "\\") {
        i++;
        continue;
      }
      if (ch === '"') inDouble = false;
    } else if (inSingle) {
      if (ch === "'") inSingle = false;
    } else if (ch === '"') {
      inDouble = true;
    } else if (ch === "'") {
      inSingle = true;
    } else if (ch === "#") {
      return line.slice(0, i).trim();
    }
  }
  return line.trim();
}

function parseTableHeader(line) {
  const code = stripTomlInlineComment(line);
  let isArrayTable = false;
  let inner = null;
  if (code.startsWith("[[") && code.endsWith("]]")) {
    isArrayTable = true;
    inner = code.slice(2, -2).trim();
  } else if (code.startsWith("[") && code.endsWith("]")) {
    inner = code.slice(1, -1).trim();
  } else {
    return null;
  }
  if (!inner) return null;
  return { name: inner, isArrayTable };
}

function parseKeyStart(line) {
  const trimmed = line.trimStart();
  if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("[")) return null;

  // Locate unquoted '='
  let inSingle = false;
  let inDouble = false;
  let eqIdx = -1;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inDouble) {
      if (ch === "\\") {
        i++;
        continue;
      }
      if (ch === '"') inDouble = false;
    } else if (inSingle) {
      if (ch === "'") inSingle = false;
    } else if (ch === '"') {
      inDouble = true;
    } else if (ch === "'") {
      inSingle = true;
    } else if (ch === "#") {
      break;
    } else if (ch === "=") {
      eqIdx = i;
      break;
    }
  }
  if (eqIdx === -1) return null;
  const key = line.slice(0, eqIdx).trim();
  if (!key) return null;
  const rawValuePart = line.slice(eqIdx + 1);
  return { key, rawValuePart };
}

function parseTomlStringLiteral(raw) {
  const s = stripTomlInlineComment(raw).trim();
  if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
    try {
      return JSON.parse(s);
    } catch {
      return s.slice(1, -1);
    }
  }
  if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) {
    return s.slice(1, -1);
  }
  return null;
}

function parseTomlBooleanLiteral(raw) {
  const s = stripTomlInlineComment(raw).trim();
  if (s === "true") return true;
  if (s === "false") return false;
  return null;
}

function parseTomlStringArray(rawLines) {
  const cleaned = rawLines.map(stripTomlInlineComment).join(" ").trim();
  if (!cleaned.startsWith("[") || !cleaned.endsWith("]")) return null;
  const inner = cleaned.slice(1, -1).trim();
  if (!inner) return [];

  const items = [];
  let i = 0;
  while (i < inner.length) {
    while (i < inner.length && /[\s,]/.test(inner[i])) i++;
    if (i >= inner.length) break;

    const quote = inner[i];
    if (quote !== '"' && quote !== "'") return null;

    let end = i + 1;
    let escaped = false;
    while (end < inner.length) {
      const ch = inner[end];
      if (quote === '"' && escaped) {
        escaped = false;
      } else if (quote === '"' && ch === "\\") {
        escaped = true;
      } else if (ch === quote) {
        break;
      }
      end++;
    }
    if (end >= inner.length) return null;
    const token = inner.slice(i, end + 1);
    const val = parseTomlStringLiteral(token);
    if (val === null) return null;
    items.push(val);
    i = end + 1;
  }
  return items;
}

function formatTomlValue(value) {
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "string") return JSON.stringify(value);
  throw new Error(`Unsupported TOML scalar value: ${typeof value}`);
}

function formatStatusLineLines(items) {
  return [
    "status_line = [",
    ...items.map((item) => `    ${JSON.stringify(item)},`),
    "]",
  ];
}

function arraysEqual(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  return a.every((v, idx) => v === b[idx]);
}

function updateConfigToml(originalText) {
  const existed = originalText !== null;
  const eol = existed ? detectEol(originalText) : detectEol("");
  const hadContent = existed && stripBom(originalText).trim().length > 0;
  const recommendedTopLevel = [
    ["sandbox_mode", "danger-full-access"],
    ["approval_policy", "on-request"],
    ["approvals_reviewer", "auto_review"],
  ];

  const details = [];
  const differences = [];

  if (!hadContent) {
    const freshLines = [
      ...recommendedTopLevel.map(([k, v]) => `${k} = ${formatTomlValue(v)}`),
      "",
      "[tui]",
      ...formatStatusLineLines(TARGET_STATUS_LINE),
      "",
    ];
    details.push(
      "created config.toml with recommended top-level settings and [tui].status_line"
    );
    return {
      newText: joinLines(freshLines, eol),
      changed: true,
      status: existed ? "updated" : "created",
      details,
      differences,
      modelCatalogJson: null,
    };
  }

  let lines = splitLines(stripBom(originalText));

  // Step 1: Fill missing top-level keys (before first [table]); never overwrite existing values
  for (const [key, recommendedVal] of recommendedTopLevel) {
    const sections = scanToml(lines);
    const topSection = sections[0];
    const matches = topSection.entries.filter((e) => e.key === key);

    if (matches.length > 0) {
      const first = matches[0];
      const rawJoined = first.rawValueLines.join("\n");
      const currentVal =
        typeof recommendedVal === "boolean"
          ? parseTomlBooleanLiteral(rawJoined)
          : parseTomlStringLiteral(rawJoined);

      if (currentVal !== recommendedVal) {
        const displayCurrent =
          currentVal === null ? stripTomlInlineComment(rawJoined).trim() : currentVal;
        differences.push({
          key,
          current: displayCurrent,
          recommended: recommendedVal,
          message: `preserved existing ${key} = ${
            currentVal === null ? displayCurrent : JSON.stringify(currentVal)
          } (recommended: ${JSON.stringify(recommendedVal)})`,
        });
      }
    } else {
      // Insert after last non-empty line in top-level section
      let insertAt = 0;
      const topLimit =
        sections.length > 1 ? sections[1].headerLine - 1 : lines.length - 1;
      let lastNonEmpty = -1;
      for (let i = 0; i <= topLimit; i++) {
        if (lines[i].trim() !== "") lastNonEmpty = i;
      }
      insertAt = lastNonEmpty >= 0 ? lastNonEmpty + 1 : 0;
      lines.splice(insertAt, 0, `${key} = ${formatTomlValue(recommendedVal)}`);

      // Ensure a blank line separates inserted top-level keys from the first table header
      if (sections.length > 1) {
        const nextLineIdx = insertAt + 1;
        if (nextLineIdx < lines.length && lines[nextLineIdx].trim().startsWith("[")) {
          lines.splice(nextLineIdx, 0, "");
        }
      }
      details.push(`added top-level ${key} = ${formatTomlValue(recommendedVal)}`);
    }
  }

  // Step 2: Remove legacy [sandbox_workspace_write] section(s)
  {
    const sections = scanToml(lines);
    const targets = sections
      .filter((s) => !s.isArrayTable && s.name === "sandbox_workspace_write")
      .reverse();
    for (const sec of targets) {
      const deleteCount = sec.endLine - sec.headerLine + 1;
      const hasBlankBefore =
        sec.headerLine > 0 && lines[sec.headerLine - 1].trim() === "";
      const hasTableAfter =
        sec.endLine + 1 < lines.length &&
        lines[sec.endLine + 1].trim().startsWith("[");
      if (!hasBlankBefore && hasTableAfter && sec.headerLine > 0) {
        lines.splice(sec.headerLine, deleteCount, "");
      } else {
        lines.splice(sec.headerLine, deleteCount);
      }
      details.push("removed [sandbox_workspace_write] table");
    }
  }

  // Step 3: Fill missing [tui].status_line; preserve existing value untouched
  {
    const sections = scanToml(lines);
    const tuiSec = sections.find((s) => !s.isArrayTable && s.name === "tui");

    if (tuiSec) {
      const existing = tuiSec.entries.find((e) => e.key === "status_line");
      if (existing) {
        const parsed = parseTomlStringArray(existing.rawValueLines);
        if (!arraysEqual(parsed, TARGET_STATUS_LINE)) {
          const displayCurrent =
            parsed !== null
              ? parsed
              : existing.rawValueLines.map(stripTomlInlineComment).join(" ").trim();
          differences.push({
            key: "tui.status_line",
            current: displayCurrent,
            recommended: TARGET_STATUS_LINE,
            message: `preserved existing [tui].status_line = ${JSON.stringify(
              displayCurrent
            )} (recommended: ${JSON.stringify(TARGET_STATUS_LINE)})`,
          });
        }
      } else {
        let lastNonEmpty = tuiSec.headerLine;
        for (let i = tuiSec.headerLine; i <= tuiSec.endLine; i++) {
          if (lines[i].trim() !== "") lastNonEmpty = i;
        }
        lines.splice(lastNonEmpty + 1, 0, ...formatStatusLineLines(TARGET_STATUS_LINE));
        details.push("added [tui].status_line");
      }
    } else {
      // Trim trailing blank lines and append [tui]
      while (lines.length > 0 && lines[lines.length - 1].trim() === "") {
        lines.pop();
      }
      lines.push("", "[tui]", ...formatStatusLineLines(TARGET_STATUS_LINE), "");
      details.push("added [tui] table with status_line");
    }
  }

  // Extract model_catalog_json (for read-only inspection)
  const finalSections = scanToml(lines);
  const catalogEntry = finalSections[0].entries.find(
    (e) => e.key === "model_catalog_json"
  );
  const modelCatalogJson = catalogEntry
    ? parseTomlStringLiteral(catalogEntry.rawValueLines.join("\n"))
    : null;

  const newText = joinLines(lines, eol);
  const normalizedOriginal = stripBom(originalText);
  const changed = newText !== normalizedOriginal || originalText.startsWith("\uFEFF");

  return {
    newText,
    changed,
    status: changed ? "updated" : "unchanged",
    details,
    differences,
    modelCatalogJson,
  };
}

// ---------------------------------------------------------------------------
// model_catalog_json Read-only Inspector
// ---------------------------------------------------------------------------

function readFileIfExists(filePath) {
  try {
    return fs.readFileSync(filePath);
  } catch (err) {
    if (err && err.code === "ENOENT") return null;
    throw err;
  }
}

function checkModelCatalog(modelCatalogPath, codexHome) {
  if (!modelCatalogPath) {
    return { checked: false, path: null, warnings: [] };
  }

  const resolved = path.isAbsolute(modelCatalogPath)
    ? modelCatalogPath
    : path.resolve(codexHome, expandHome(modelCatalogPath));

  const warnings = [];
  let raw;
  try {
    raw = fs.readFileSync(resolved, "utf8");
  } catch (err) {
    if (err && err.code === "ENOENT") {
      warnings.push(`model_catalog_json path does not exist: ${resolved}`);
      return { checked: true, path: resolved, warnings };
    }
    if (isPermissionError(err)) throw err;
    warnings.push(`Failed to read model_catalog_json (${resolved}): ${err.message}`);
    return { checked: true, path: resolved, warnings };
  }

  try {
    const parsed = JSON.parse(stripBom(raw));
    const models = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.models)
        ? parsed.models
        : null;

    if (!models) {
      warnings.push(`model_catalog_json has unexpected format (no models array): ${resolved}`);
      return { checked: true, path: resolved, warnings };
    }

    const requiredFields = [
      "context_window",
      "max_context_window",
      "effective_context_window_percent",
    ];
    for (const model of models) {
      const name = model?.slug || model?.id || model?.display_name || "<unnamed>";
      const missing = requiredFields.filter(
        (field) => typeof model?.[field] !== "number" || model[field] <= 0
      );
      if (missing.length > 0) {
        warnings.push(
          `Model "${name}" in ${resolved} is missing positive numeric fields: ${missing.join(", ")}`
        );
      }
    }
    return { checked: true, path: resolved, modelCount: models.length, warnings };
  } catch (err) {
    if (isPermissionError(err)) throw err;
    warnings.push(`Failed to inspect model_catalog_json (${resolved}): ${err.message}`);
    return { checked: true, path: resolved, warnings };
  }
}

// ---------------------------------------------------------------------------
// default.rules Parser & Idempotent Managed-Block Consolidator
// ---------------------------------------------------------------------------

function renderManagedRulesBlock(eol) {
  const lines = [MANAGED_BLOCK_START];
  for (const rule of MANAGED_RULES) {
    lines.push("prefix_rule(");
    lines.push(`    pattern = ${formatStarlarkList(rule.pattern)},`);
    lines.push(`    decision = ${JSON.stringify(rule.decision)},`);
    lines.push(`    justification = ${JSON.stringify(rule.justification)},`);
    lines.push(")");
  }
  lines.push(MANAGED_BLOCK_END);
  return lines.join(eol);
}

function formatStarlarkList(items) {
  const parts = items.map((item) =>
    Array.isArray(item) ? formatStarlarkList(item) : JSON.stringify(item)
  );
  return `[${parts.join(", ")}]`;
}

function canonicalizePattern(pattern) {
  if (!Array.isArray(pattern)) return null;
  const norm = pattern.map((el) => {
    if (typeof el === "string") return el;
    if (Array.isArray(el) && el.every((x) => typeof x === "string")) {
      return [...el].sort();
    }
    return null;
  });
  if (norm.some((x) => x === null)) return null;
  return JSON.stringify(norm);
}

const MANAGED_SIGNATURES = new Map(
  MANAGED_RULES.map((r) => [
    `${canonicalizePattern(r.pattern)}|${r.decision}`,
    r,
  ])
);

const MANAGED_CMD_PREFIXES = new Set(
  MANAGED_RULES.map((r) =>
    r.pattern[0] === "git" ? `git ${r.pattern[1]}` : String(r.pattern[0])
  )
);

/**
 * Find all top-level `prefix_rule(...)` calls with character offsets.
 */
function findPrefixRuleCalls(text) {
  const calls = [];
  const len = text.length;
  let i = 0;

  while (i < len) {
    const ch = text[i];

    // Skip comments
    if (ch === "#") {
      while (i < len && text[i] !== "\n") i++;
      continue;
    }

    // Skip string literals
    if (ch === '"' || ch === "'") {
      i = skipStarlarkString(text, i);
      continue;
    }

    // Check identifier boundary before prefix_rule
    if (
      text.startsWith("prefix_rule", i) &&
      (i === 0 || !/[A-Za-z0-9_]/.test(text[i - 1]))
    ) {
      let j = i + "prefix_rule".length;
      while (j < len && /[ \t]/.test(text[j])) j++;
      if (j < len && text[j] === "(") {
        const closeIdx = findMatchingParen(text, j);
        if (closeIdx !== -1) {
          // Extend to full line start if only whitespace precedes `prefix_rule`
          let spanStart = i;
          while (spanStart > 0 && (text[spanStart - 1] === " " || text[spanStart - 1] === "\t")) {
            spanStart--;
          }
          let spanEnd = closeIdx + 1;
          while (spanEnd < len && (text[spanEnd] === " " || text[spanEnd] === "\t")) {
            spanEnd++;
          }
          if (spanEnd < len && text[spanEnd] === "\r") spanEnd++;
          if (spanEnd < len && text[spanEnd] === "\n") spanEnd++;

          calls.push({
            start: spanStart,
            end: spanEnd,
            argsText: text.slice(j + 1, closeIdx),
          });
          i = closeIdx + 1;
          continue;
        }
      }
    }

    i++;
  }

  return calls;
}

function skipStarlarkString(text, startIdx) {
  const quote = text[startIdx];
  const isTriple = text.slice(startIdx, startIdx + 3) === quote.repeat(3);
  let i = startIdx + (isTriple ? 3 : 1);
  while (i < text.length) {
    if (text[i] === "\\") {
      i += 2;
      continue;
    }
    if (isTriple) {
      if (text.slice(i, i + 3) === quote.repeat(3)) return i + 3;
    } else if (text[i] === quote) {
      return i + 1;
    }
    i++;
  }
  return text.length;
}

function findMatchingParen(text, openIdx) {
  let depth = 0;
  let i = openIdx;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "#") {
      while (i < text.length && text[i] !== "\n") i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      i = skipStarlarkString(text, i);
      continue;
    }
    if (ch === "(") depth++;
    else if (ch === ")") {
      depth--;
      if (depth === 0) return i;
    }
    i++;
  }
  return -1;
}

function parsePrefixRuleArgs(argsText) {
  const result = { pattern: null, decision: null };
  let i = 0;
  const len = argsText.length;

  const skipWsAndComments = () => {
    while (i < len) {
      if (/\s/.test(argsText[i])) {
        i++;
      } else if (argsText[i] === "#") {
        while (i < len && argsText[i] !== "\n") i++;
      } else {
        break;
      }
    }
  };

  const parseString = () => {
    const quote = argsText[i];
    if (quote !== '"' && quote !== "'") return null;
    const end = skipStarlarkString(argsText, i);
    const raw = argsText.slice(i, end);
    i = end;
    if (quote === '"') {
      try {
        return JSON.parse(raw);
      } catch {
        return raw.slice(1, -1);
      }
    }
    return raw.slice(1, -1).replace(/\\'/g, "'").replace(/\\\\/g, "\\");
  };

  const parseValue = () => {
    skipWsAndComments();
    if (i >= len) return null;
    const ch = argsText[i];
    if (ch === '"' || ch === "'") return parseString();
    if (ch === "[") {
      i++;
      const arr = [];
      while (i < len) {
        skipWsAndComments();
        if (i < len && argsText[i] === "]") {
          i++;
          return arr;
        }
        const item = parseValue();
        if (item === null) return null;
        arr.push(item);
        skipWsAndComments();
        if (i < len && argsText[i] === ",") i++;
      }
      return null;
    }
    // Skip unsupported expression until comma at depth 0
    let depth = 0;
    const start = i;
    while (i < len) {
      const c = argsText[i];
      if (c === '"' || c === "'") {
        i = skipStarlarkString(argsText, i);
        continue;
      }
      if (c === "(" || c === "[" || c === "{") depth++;
      else if (c === ")" || c === "]" || c === "}") {
        if (depth === 0) break;
        depth--;
      } else if (c === "," && depth === 0) {
        break;
      }
      i++;
    }
    return argsText.slice(start, i).trim();
  };

  while (i < len) {
    skipWsAndComments();
    if (i >= len) break;
    const identMatch = argsText.slice(i).match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=/);
    if (!identMatch) {
      parseValue();
      skipWsAndComments();
      if (i < len && argsText[i] === ",") i++;
      continue;
    }
    const key = identMatch[1];
    i += identMatch[0].length;
    const val = parseValue();
    if (key === "pattern") result.pattern = val;
    else if (key === "decision") result.decision = val;
    skipWsAndComments();
    if (i < len && argsText[i] === ",") i++;
  }

  return result;
}

function findManagedBlocks(text) {
  const blocks = [];
  let cursor = 0;

  while (cursor < text.length) {
    let nextMatch = null;
    for (const marker of MANAGED_BLOCK_MARKERS) {
      const idx = text.indexOf(marker.start, cursor);
      if (idx !== -1 && (nextMatch === null || idx < nextMatch.startIdx)) {
        nextMatch = { startIdx: idx, marker };
      }
    }
    if (!nextMatch) break;

    const endSearchFrom = nextMatch.startIdx + nextMatch.marker.start.length;
    const endIdx = text.indexOf(nextMatch.marker.end, endSearchFrom);
    if (endIdx === -1) {
      cursor = endSearchFrom;
      continue;
    }

    const blockEnd = endIdx + nextMatch.marker.end.length;
    blocks.push({
      start: nextMatch.startIdx,
      end: blockEnd,
      isLegacy: nextMatch.marker.isLegacy,
    });
    cursor = blockEnd;
  }

  return blocks;
}

function removeBlockSpans(text, spans) {
  if (spans.length === 0) return text;
  let result = text;
  for (let i = spans.length - 1; i >= 0; i--) {
    let { start, end } = spans[i];
    while (start > 0 && (result[start - 1] === " " || result[start - 1] === "\t")) {
      start--;
    }
    while (end < result.length && (result[end] === " " || result[end] === "\t")) {
      end++;
    }
    if (end < result.length && result[end] === "\n") {
      end++;
    }
    result = result.slice(0, start) + result.slice(end);
  }
  return result.replace(/\n{3,}/g, "\n\n");
}

function updateDefaultRules(originalText) {
  const existed = originalText !== null;
  const eol = existed ? detectEol(originalText) : detectEol("");
  const managedBlock = renderManagedRulesBlock(eol);
  const details = [];
  const warnings = [];

  if (!existed || stripBom(originalText).trim().length === 0) {
    return {
      newText: `${managedBlock}${eol}`,
      changed: true,
      status: existed ? "updated" : "created",
      details: [`added managed block with ${MANAGED_RULES.length} dangerous-command prompt rules`],
      warnings,
    };
  }

  const normalizedOriginal = stripBom(originalText);
  const text = normalizedOriginal.replace(/\r\n/g, "\n");
  const managedBlockLf = renderManagedRulesBlock("\n");

  const blocks = findManagedBlocks(text);

  if (blocks.length > 0) {
    // Prefer the first current-marker block as primary; otherwise migrate the first legacy block in place.
    const primary = blocks.find((b) => !b.isLegacy) || blocks[0];
    const extraBefore = blocks.filter((b) => b !== primary && b.end <= primary.start);
    const extraAfter = blocks
      .filter((b) => b !== primary && b.start >= primary.end)
      .map((b) => ({
        start: b.start - primary.end,
        end: b.end - primary.end,
        isLegacy: b.isLegacy,
      }));

    let before = removeBlockSpans(text.slice(0, primary.start), extraBefore);
    let after = removeBlockSpans(text.slice(primary.end), extraAfter);

    if (extraBefore.length > 0) {
      if (before.trim() === "") {
        before = "";
      } else if (!text.startsWith("\n")) {
        before = before.replace(/^\n+/, "");
      }
    }
    if (extraAfter.length > 0 && after.trim() === "") {
      after = "\n";
    }

    // Check outside the managed block for any exact duplicate legacy rules and remove them
    const { cleaned: cleanedBefore, consolidatedCount: c1, customWarnings: w1 } =
      consolidateLegacyRules(before);
    const { cleaned: cleanedAfter, consolidatedCount: c2, customWarnings: w2 } =
      consolidateLegacyRules(after);
    warnings.push(...w1, ...w2);

    const updatedLf = `${cleanedBefore}${managedBlockLf}${cleanedAfter}`;
    const finalText = updatedLf.replace(/\n/g, eol);
    const changed = finalText !== normalizedOriginal || originalText.startsWith("\uFEFF");

    const extraCount = extraBefore.length + extraAfter.length;
    const hadLegacyExtra =
      extraBefore.some((b) => b.isLegacy) || extraAfter.some((b) => b.isLegacy);

    if (changed) {
      if (primary.isLegacy) {
        details.push(
          "migrated legacy init-project managed rules block to init-agent-workspace"
        );
      } else {
        details.push("updated existing managed rules block");
      }
      if (extraCount > 0) {
        details.push(
          hadLegacyExtra
            ? `removed ${extraCount} redundant/legacy managed rules block(s)`
            : `removed ${extraCount} redundant managed rules block(s)`
        );
      }
      if (c1 + c2 > 0) {
        details.push(`consolidated ${c1 + c2} duplicate legacy rule(s) outside managed block`);
      }
    }
    return {
      newText: finalText,
      changed,
      status: changed ? "updated" : "unchanged",
      details,
      warnings,
    };
  }

  // No managed block yet: consolidate any exact-matching legacy rules to avoid duplicates
  const { cleaned, consolidatedCount, customWarnings } = consolidateLegacyRules(text);
  warnings.push(...customWarnings);

  const trimmedBase = cleaned.replace(/\n+$/, "");
  const updatedLf = trimmedBase
    ? `${trimmedBase}\n\n${managedBlockLf}\n`
    : `${managedBlockLf}\n`;
  const finalText = updatedLf.replace(/\n/g, eol);

  if (consolidatedCount > 0) {
    details.push(
      `consolidated ${consolidatedCount} legacy matching rule(s) into managed block (0 duplicates)`
    );
  } else {
    details.push(
      `appended managed block with ${MANAGED_RULES.length} dangerous-command prompt rules`
    );
  }

  return {
    newText: finalText,
    changed: true,
    status: "updated",
    details,
    warnings,
  };
}

function consolidateLegacyRules(text) {
  const calls = findPrefixRuleCalls(text);
  const spansToRemove = [];
  const customWarnings = [];

  for (const call of calls) {
    const parsed = parsePrefixRuleArgs(call.argsText);
    if (!Array.isArray(parsed.pattern) || parsed.pattern.length === 0) continue;

    const sig = `${canonicalizePattern(parsed.pattern)}|${parsed.decision}`;
    if (MANAGED_SIGNATURES.has(sig)) {
      spansToRemove.push(call);
      continue;
    }

    // Warn (do NOT delete) if user has a customized rule on one of the managed dangerous commands
    const cmdPrefix =
      parsed.pattern[0] === "git" && typeof parsed.pattern[1] === "string"
        ? `git ${parsed.pattern[1]}`
        : String(parsed.pattern[0]);
    if (MANAGED_CMD_PREFIXES.has(cmdPrefix) && parsed.decision !== "allow") {
      customWarnings.push(
        `Preserved custom non-identical rule for "${cmdPrefix}" (decision=${JSON.stringify(parsed.decision)})`
      );
    }
  }

  if (spansToRemove.length === 0) {
    return { cleaned: text, consolidatedCount: 0, customWarnings };
  }

  let cleaned = text;
  for (let i = spansToRemove.length - 1; i >= 0; i--) {
    const span = spansToRemove[i];
    cleaned = cleaned.slice(0, span.start) + cleaned.slice(span.end);
  }
  cleaned = cleaned.replace(/\n{3,}/g, "\n\n");

  return {
    cleaned,
    consolidatedCount: spansToRemove.length,
    customWarnings,
  };
}

// ---------------------------------------------------------------------------
// Output Formatting
// ---------------------------------------------------------------------------

function emitResult(result, jsonMode) {
  if (jsonMode) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return;
  }

  if (!result.ok) {
    process.stderr.write(
      `[ERROR] (${result.error.code}) ${result.error.message}\n`
    );
    if (result.error.details) {
      process.stderr.write(`${result.error.details}\n`);
    }
    if (result.rolledBack) {
      process.stderr.write("All modified files have been rolled back.\n");
    }
    return;
  }

  const mode = result.dryRun ? "DRY-RUN" : "OK";
  process.stdout.write(`[${mode}] Codex CLI setup (${result.codexHome})\n`);
  process.stdout.write(`- codex version: ${result.codexVersion || "unknown"}\n`);
  process.stdout.write(
    `- config.toml: ${result.changes.configToml.status}` +
      (result.changes.configToml.backup ? ` (backup: ${result.changes.configToml.backup})` : "") +
      "\n"
  );
  for (const d of result.changes.configToml.details) {
    process.stdout.write(`    * ${d}\n`);
  }
  const diffs = result.changes.configToml.differences || [];
  if (diffs.length > 0) {
    process.stdout.write("- config.toml differences (preserved existing values):\n");
    for (const diff of diffs) {
      process.stdout.write(`    ~ ${diff.message}\n`);
    }
  }
  process.stdout.write(
    `- default.rules: ${result.changes.defaultRules.status}` +
      (result.changes.defaultRules.backup ? ` (backup: ${result.changes.defaultRules.backup})` : "") +
      "\n"
  );
  for (const d of result.changes.defaultRules.details) {
    process.stdout.write(`    * ${d}\n`);
  }

  const allWarnings = [
    ...(result.checks.modelCatalog?.warnings || []),
    ...(result.changes.defaultRules?.warnings || []),
  ];
  if (allWarnings.length > 0) {
    process.stdout.write("- warnings:\n");
    for (const w of allWarnings) {
      process.stdout.write(`    ! ${w}\n`);
    }
  }

  if (!result.dryRun) {
    process.stdout.write(
      `- verification: features list=${result.checks.codexFeaturesList.passed ? "PASS" : "FAIL"}` +
        (result.checks.codexExecpolicyCheck.skipped
          ? ", execpolicy check=SKIPPED"
          : `, execpolicy check=${result.checks.codexExecpolicyCheck.passed ? "PASS" : "FAIL"} (decision=${result.checks.codexExecpolicyCheck.decision})`) +
        "\n"
    );
  }
  if (result.nextSteps.length > 0) {
    process.stdout.write("- next steps:\n");
    for (const s of result.nextSteps) {
      process.stdout.write(`    > ${s}\n`);
    }
  }
}

// ---------------------------------------------------------------------------
// Main Execution
// ---------------------------------------------------------------------------

export function runSetupCodexCli(rawOpts = {}) {
  const opts = {
    dryRun: Boolean(rawOpts.dryRun),
    codexHome: rawOpts.codexHome || null,
    noRules: Boolean(rawOpts.noRules),
    noBackup: Boolean(rawOpts.noBackup),
  };

  const codexHome = resolveCodexHome(opts.codexHome);
  const configPath = path.join(codexHome, "config.toml");
  const rulesPath = path.join(codexHome, "rules", "default.rules");

  // 1. Preflight: verify codex CLI is installed and runnable before touching any files
  const codexBin = findCodexExecutable();
  if (!codexBin) {
    return {
      exitCode: EXIT_CODEX_NOT_FOUND,
      result: {
        ok: false,
        codexHome,
        error: {
          code: "CODEX_NOT_FOUND",
          message:
            "Codex CLI (`codex`) was not found in PATH. No files were modified.",
        },
      },
    };
  }

  const versionRun = runCodex(codexBin, ["--version"]);
  if (versionRun.error || versionRun.status !== 0) {
    const combined = `${versionRun.stderr || ""}\n${versionRun.stdout || ""}`.trim();
    if (isPermissionError(versionRun.error) || isPermissionError(combined)) {
      return {
        exitCode: EXIT_PERMISSION_DENIED,
        result: {
          ok: false,
          codexHome,
          error: {
            code: "PERMISSION_DENIED",
            message: "Permission denied while executing `codex --version`.",
            details: combined || versionRun.error?.message,
          },
        },
      };
    }
    return {
      exitCode: EXIT_CODEX_NOT_FOUND,
      result: {
        ok: false,
        codexHome,
        error: {
          code: "CODEX_NOT_FOUND",
          message: "`codex --version` failed during preflight check. No files were modified.",
          details: combined || versionRun.error?.message,
        },
      },
    };
  }
  const codexVersion = (versionRun.stdout || "").trim();

  // 2. Read existing files (distinguish ENOENT from EACCES/EPERM)
  let originalConfigBuf = null;
  let originalRulesBuf = null;
  try {
    originalConfigBuf = readFileIfExists(configPath);
    if (!opts.noRules) {
      originalRulesBuf = readFileIfExists(rulesPath);
    }
  } catch (err) {
    const code = isPermissionError(err) ? "PERMISSION_DENIED" : "READ_FAILED";
    return {
      exitCode: isPermissionError(err) ? EXIT_PERMISSION_DENIED : EXIT_ERROR,
      result: {
        ok: false,
        codexHome,
        error: {
          code,
          message: `Failed to read existing Codex configuration: ${err.message}`,
        },
      },
    };
  }

  // 3. Compute target contents in memory
  const configResult = updateConfigToml(
    originalConfigBuf ? originalConfigBuf.toString("utf8") : null
  );

  const rulesResult = opts.noRules
    ? {
        newText: null,
        changed: false,
        status: "skipped",
        details: ["--no-rules specified"],
        warnings: [],
      }
    : updateDefaultRules(
        originalRulesBuf ? originalRulesBuf.toString("utf8") : null
      );

  // 4. Inspect model_catalog_json (read-only)
  let modelCatalogCheck;
  try {
    modelCatalogCheck = checkModelCatalog(configResult.modelCatalogJson, codexHome);
  } catch (err) {
    return {
      exitCode: isPermissionError(err) ? EXIT_PERMISSION_DENIED : EXIT_ERROR,
      result: {
        ok: false,
        codexHome,
        error: {
          code: isPermissionError(err) ? "PERMISSION_DENIED" : "CATALOG_CHECK_FAILED",
          message: `Failed to read model_catalog_json: ${err.message}`,
        },
      },
    };
  }

  // 5. Dry-run exits before any disk mutations
  if (opts.dryRun) {
    return {
      exitCode: EXIT_OK,
      result: {
        ok: true,
        dryRun: true,
        codexHome,
        codexVersion,
        changes: {
          configToml: {
            path: configPath,
            status: configResult.changed
              ? configResult.status === "created"
                ? "would-create"
                : "would-update"
              : "unchanged",
            backup: null,
            details: configResult.details,
            differences: configResult.differences,
          },
          defaultRules: {
            path: rulesPath,
            status: rulesResult.changed
              ? rulesResult.status === "created"
                ? "would-create"
                : "would-update"
              : rulesResult.status,
            backup: null,
            details: rulesResult.details,
            warnings: rulesResult.warnings,
          },
        },
        checks: {
          modelCatalog: modelCatalogCheck,
          codexFeaturesList: { skipped: true },
          codexExecpolicyCheck: { skipped: true },
        },
        nextSteps: [],
      },
    };
  }

  // 6. Apply changes with backup + rollback tracking
  const timestamp = formatTimestamp();
  const writtenSnapshots = [];
  let configBackupPath = null;
  let rulesBackupPath = null;

  const rollback = () => {
    for (let i = writtenSnapshots.length - 1; i >= 0; i--) {
      const snap = writtenSnapshots[i];
      try {
        if (snap.existed) {
          fs.writeFileSync(snap.filePath, snap.originalBuf);
        } else if (fs.existsSync(snap.filePath)) {
          fs.unlinkSync(snap.filePath);
        }
      } catch {
        // best-effort rollback
      }
    }
  };

  try {
    if (configResult.changed) {
      fs.mkdirSync(codexHome, { recursive: true });
      if (originalConfigBuf !== null && !opts.noBackup) {
        configBackupPath = `${configPath}.bak-${timestamp}`;
        fs.writeFileSync(configBackupPath, originalConfigBuf);
      }
      writtenSnapshots.push({
        filePath: configPath,
        existed: originalConfigBuf !== null,
        originalBuf: originalConfigBuf,
      });
      fs.writeFileSync(configPath, Buffer.from(configResult.newText, "utf8"));
    }

    if (rulesResult.changed) {
      fs.mkdirSync(path.dirname(rulesPath), { recursive: true });
      if (originalRulesBuf !== null && !opts.noBackup) {
        rulesBackupPath = `${rulesPath}.bak-${timestamp}`;
        fs.writeFileSync(rulesBackupPath, originalRulesBuf);
      }
      writtenSnapshots.push({
        filePath: rulesPath,
        existed: originalRulesBuf !== null,
        originalBuf: originalRulesBuf,
      });
      fs.writeFileSync(rulesPath, Buffer.from(rulesResult.newText, "utf8"));
    }
  } catch (err) {
    rollback();
    const perm = isPermissionError(err);
    return {
      exitCode: perm ? EXIT_PERMISSION_DENIED : EXIT_ERROR,
      result: {
        ok: false,
        codexHome,
        rolledBack: writtenSnapshots.length > 0,
        error: {
          code: perm ? "PERMISSION_DENIED" : "WRITE_FAILED",
          message: `Failed to write Codex configuration: ${err.message}`,
        },
      },
    };
  }

  // 7. Post-write verification via Codex CLI
  const featuresRun = runCodex(codexBin, ["features", "list"], {
    CODEX_HOME: codexHome,
  });
  if (featuresRun.error || featuresRun.status !== 0) {
    const details = `${featuresRun.stderr || ""}\n${featuresRun.stdout || ""}`.trim();
    const perm = isPermissionError(featuresRun.error) || isPermissionError(details);
    rollback();
    return {
      exitCode: perm ? EXIT_PERMISSION_DENIED : EXIT_ERROR,
      result: {
        ok: false,
        codexHome,
        rolledBack: writtenSnapshots.length > 0,
        error: {
          code: perm ? "PERMISSION_DENIED" : "CONFIG_VERIFY_FAILED",
          message: "`codex features list` failed to load config.toml.",
          details: details || featuresRun.error?.message,
        },
      },
    };
  }

  let execpolicyCheck = { skipped: true, passed: true, decision: null };
  if (!opts.noRules) {
    const policyRun = runCodex(
      codexBin,
      [
        "execpolicy",
        "check",
        "--pretty",
        "--rules",
        rulesPath,
        "--",
        "git",
        "push",
        "--force",
        "origin",
        "main",
      ],
      { CODEX_HOME: codexHome }
    );

    const outStr = (policyRun.stdout || "").trim();
    const errStr = (policyRun.stderr || "").trim();
    const combined = `${errStr}\n${outStr}`.trim();

    if (policyRun.error || policyRun.status !== 0) {
      const perm = isPermissionError(policyRun.error) || isPermissionError(combined);
      rollback();
      return {
        exitCode: perm ? EXIT_PERMISSION_DENIED : EXIT_ERROR,
        result: {
          ok: false,
          codexHome,
          rolledBack: writtenSnapshots.length > 0,
          error: {
            code: perm ? "PERMISSION_DENIED" : "RULES_VERIFY_FAILED",
            message: "`codex execpolicy check` failed to validate default.rules.",
            details: combined || policyRun.error?.message,
          },
        },
      };
    }

    let decision = null;
    try {
      const parsedOut = JSON.parse(outStr);
      decision = parsedOut?.decision ?? null;
    } catch {
      // fall through to failure below
    }

    if (decision !== "prompt") {
      rollback();
      return {
        exitCode: EXIT_ERROR,
        result: {
          ok: false,
          codexHome,
          rolledBack: writtenSnapshots.length > 0,
          error: {
            code: "RULES_VERIFY_FAILED",
            message: `Expected execpolicy decision "prompt" for "git push --force origin main", got ${JSON.stringify(decision)}.`,
            details: outStr,
          },
        },
      };
    }

    execpolicyCheck = { skipped: false, passed: true, decision };
  }

  // 8. Success
  const nextSteps = [];
  if (configResult.changed || rulesResult.changed) {
    nextSteps.push(
      "退出并重启 codex（或新开会话），在 CLI 内执行 /statusline 与 /debug-config 核对最终生效配置。"
    );
  }
  if (modelCatalogCheck.warnings.length > 0) {
    nextSteps.push(
      "请根据 modelCatalog warnings 补齐自定义模型条目中的 context_window / max_context_window / effective_context_window_percent。"
    );
  }

  return {
    exitCode: EXIT_OK,
    result: {
      ok: true,
      dryRun: false,
      codexHome,
      codexVersion,
      changes: {
        configToml: {
          path: configPath,
          status: configResult.status,
          backup: configBackupPath,
          details: configResult.details,
          differences: configResult.differences,
        },
        defaultRules: {
          path: rulesPath,
          status: rulesResult.status,
          backup: rulesBackupPath,
          details: rulesResult.details,
          warnings: rulesResult.warnings,
        },
      },
      checks: {
        modelCatalog: modelCatalogCheck,
        codexFeaturesList: { passed: true },
        codexExecpolicyCheck: execpolicyCheck,
      },
      nextSteps,
    },
  };
}

function main() {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.error) {
    const jsonMode = process.argv.includes("--json");
    emitResult(
      {
        ok: false,
        error: { code: "INVALID_ARGS", message: parsed.error },
      },
      jsonMode
    );
    process.exit(EXIT_INVALID_ARGS);
  }

  const { opts } = parsed;
  if (opts.help) {
    printHelp();
    process.exit(EXIT_OK);
  }

  const { exitCode, result } = runSetupCodexCli(opts);
  emitResult(result, opts.json);
  process.exit(exitCode);
}

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  main();
}
