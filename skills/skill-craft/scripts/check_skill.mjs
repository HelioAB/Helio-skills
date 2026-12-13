#!/usr/bin/env node
/**
 * check_skill.mjs — Standalone Agent Skills Open Spec static check script
 *
 * Runtime requirement: Node.js >= 18 ESM, zero external dependencies, cross-platform (Windows / macOS / Linux).
 * Usage:
 *   node scripts/check_skill.mjs <skill-dir> [--json] [--help]
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { isMap, isScalar, LineCounter, parseDocument } from "./vendor/yaml.mjs";

export const SEVERITY_ORDER = {
  Blocker: 0,
  Major: 1,
  Minor: 2,
  Info: 3,
};

export const OPEN_SPEC_KEYS = new Set([
  "name",
  "description",
  "license",
  "compatibility",
  "metadata",
  "allowed-tools",
]);

export const KNOWN_HOST_EXTENSION_KEYS = new Set([
  "disable-model-invocation",
  "user-invocable",
  "context",
  "argument-hint",
  "model",
  "agent",
  "hooks",
  "effort",
  "paths",
  "shell",
]);

export const STANDARD_ROOT_DIRS = new Set(["scripts", "references", "assets"]);

export const DISALLOWED_AUX_FILES = new Set([
  "readme.md",
  "readme.txt",
  "readme",
  "changelog.md",
  "changelog.txt",
  "changelog",
  "history.md",
  "installation_guide.md",
  "installation.md",
  "install.md",
  "quick_reference.md",
  "quickstart.md",
  "contributing.md",
  "contributors.md",
  "code_of_conduct.md",
  "release_notes.md",
  "migration_guide.md",
  "development.md",
]);

const SPEC_RULES = new Set([
  "skill-md-missing", "frontmatter-invalid", "name-invalid", "name-dir-mismatch",
  "description-missing", "description-too-long", "compatibility-invalid",
  "metadata-invalid", "allowed-tools-invalid",
]);

function ruleSource(rule) {
  if (SPEC_RULES.has(rule)) return "Open Spec";
  if (rule === "frontmatter-incomplete") return "Validation incomplete";
  if (rule === "frontmatter-host-extension" || rule === "non-standard-entry") return "Compatibility";
  return "Engineering guidance";
}

const PLACEHOLDER_PATTERNS = [
  { regex: /\[TODO(?:[:\s\]])/i, label: "[TODO:...]" },
  { regex: /__[A-Z0-9_]*PLACEHOLDER[A-Z0-9_]*__/i, label: "__PLACEHOLDER__" },
  { regex: /__TODO__/i, label: "__TODO__" },
  { regex: /\b(?:TODO|FIXME)\s*:\s*Replace\b/i, label: "TODO: Replace" },
  { regex: /\[INSERT\s+[^\]]+\]/i, label: "[INSERT ...]" },
];

const USAGE_TEXT = `Usage:
  node scripts/check_skill.mjs <skill-dir> [--json] [--help]

Arguments:
  <skill-dir>   Root directory of the skill to check (must contain SKILL.md)

Options:
  --json        Output the structured check report as JSON
  --help, -h    Show this help message

Exit codes:
  0             Target directory is valid and Blocker count is 0 (Major / Minor / Info may still be present)
  1             At least 1 Blocker was found, or CLI arguments / target path are invalid`;

const YAML_NODE_TYPE = Symbol.for("yaml.node.type");
const YAML_ALIAS_TYPE = Symbol.for("yaml.alias");

function findInvalidYamlChar(lines, closeIdx) {
  for (let i = 1; i < closeIdx; i += 1) {
    const line = lines[i];
    for (let j = 0; j < line.length; j += 1) {
      const code = line.charCodeAt(j);
      if (code >= 0xd800 && code <= 0xdbff) {
        const next = j + 1 < line.length ? line.charCodeAt(j + 1) : 0;
        if (next >= 0xdc00 && next <= 0xdfff) {
          j += 1;
          continue;
        }
        return { line: i + 1, code };
      }
      if (
        code <= 0x08 ||
        code === 0x0b ||
        code === 0x0c ||
        (code >= 0x0e && code <= 0x1f) ||
        code === 0x7f ||
        (code >= 0x80 && code <= 0x84) ||
        (code >= 0x86 && code <= 0x9f) ||
        (code >= 0xdc00 && code <= 0xdfff) ||
        code === 0xfffe ||
        code === 0xffff
      ) {
        return { line: i + 1, code };
      }
    }
  }
  return null;
}

function findUnresolvedAlias(node, doc) {
  if (!node || typeof node !== "object") return null;
  if (node[YAML_NODE_TYPE] === YAML_ALIAS_TYPE) {
    return node.resolve(doc) ? null : node;
  }
  if (Array.isArray(node.items)) {
    for (const item of node.items) {
      const found = findUnresolvedAlias(item, doc);
      if (found) return found;
    }
  }
  if (node.key) {
    const found = findUnresolvedAlias(node.key, doc);
    if (found) return found;
  }
  if (node.value) {
    const found = findUnresolvedAlias(node.value, doc);
    if (found) return found;
  }
  return null;
}

function hasTopLevelToolDelimiter(value) {
  let depth = 0;
  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i];
    if (ch === "(") {
      depth += 1;
    } else if (ch === ")" && depth > 0) {
      depth -= 1;
    } else if (depth === 0 && (ch === "," || ch === ";")) {
      return true;
    }
  }
  return false;
}

export function parseFrontmatter(rawContent) {
  const normalized = rawContent.charCodeAt(0) === 0xfeff ? rawContent.slice(1) : rawContent;
  const lines = normalized.split(/\r?\n/);

  if (lines.length === 0 || !/^---[ \t]*$/.test(lines[0])) {
    return {
      ok: false,
      error: { line: 1, message: "SKILL.md must begin with a '---' YAML frontmatter delimiter on line 1" },
      lines,
    };
  }

  let closeIdx = -1;
  for (let i = 1; i < lines.length; i += 1) {
    if (/^---[ \t]*$/.test(lines[i])) {
      closeIdx = i;
      break;
    }
  }

  if (closeIdx === -1) {
    return {
      ok: false,
      error: { line: 1, message: "YAML frontmatter is missing closing '---' delimiter (opened on line 1)" },
      lines,
    };
  }

  // Parse only the header. Offsets start immediately after the opening delimiter.
  const counter = new LineCounter();
  const lineAt = offset => Math.min(closeIdx, counter.linePos(offset).line + 1);
  const fail = (line, message, incomplete = false) => ({
    ok: false, error: { line, message, incomplete }, lines,
  });
  const invalidChar = findInvalidYamlChar(lines, closeIdx);
  if (invalidChar) {
    const hex = invalidChar.code.toString(16).toUpperCase().padStart(4, "0");
    return fail(invalidChar.line, `Disallowed raw YAML character U+${hex} in frontmatter (YAML 1.2.2 §5.1)`);
  }
  let data, keyLines, typedData;
  try {
    const doc = parseDocument(lines.slice(1, closeIdx).join("\n") + "\n", {
      lineCounter: counter, prettyErrors: false, version: "1.2",
    });
    const error = doc.errors[0];
    if (error) return fail(lineAt(error.pos[0]), error.message);
    const warning = doc.warnings[0];
    if (warning) {
      return fail(lineAt(warning.pos[0]), `YAML validation incomplete. Use core YAML types and retry. ${warning.message}`, true);
    }
    const unresolvedAlias = findUnresolvedAlias(doc.contents, doc);
    if (unresolvedAlias) {
      const line = lineAt(unresolvedAlias.range?.[0] ?? 0);
      return fail(line, `Unresolved YAML alias '*${unresolvedAlias.source}' (the anchor must be defined before the alias)`);
    }
    if (!isMap(doc.contents) || !doc.contents.items.length) {
      return fail(1, "Frontmatter must be a non-empty YAML mapping");
    }
    keyLines = Object.create(null);
    for (const { key } of doc.contents.items) {
      const line = lineAt(key?.range?.[0] ?? 0);
      if (!isScalar(key) || typeof key.value !== "string") {
        return fail(line, "Frontmatter field names must be strings");
      }
      keyLines[key.value] = line;
    }
    // Preserve numeric vs quoted string keys for field checks, including mixed maps.
    typedData = doc.toJS({ mapAsMap: true });
    data = doc.toJS();
  } catch (err) {
    return fail(1, `YAML validation incomplete. Simplify aliases or nesting and retry. ${err.message}`, true);
  }

  const bodyLines = lines.slice(closeIdx + 1);
  // Drop a single trailing empty string caused by trailing newline at EOF for accurate line count
  const totalLines = lines.length > 0 && lines[lines.length - 1] === "" ? lines.length - 1 : lines.length;
  const trimmedBodyLines =
    bodyLines.length > 0 && bodyLines[bodyLines.length - 1] === "" ? bodyLines.slice(0, -1) : bodyLines;

  return {
    ok: true,
    data,
    typedData,
    keyLines,
    closeLine: closeIdx + 1,
    bodyStartLine: closeIdx + 2,
    totalLines,
    bodyLines: trimmedBodyLines,
    lines,
  };
}

function stripInlineCodeSpans(line) {
  return line.replace(/`+[^`]*`+/g, "");
}

function scanPlaceholdersInText(text, file, startLine, isMarkdownBody, findings) {
  const lines = text.split(/\r?\n/);
  let inFence = false;
  let fenceChar = "";
  let fenceLen = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
    const lineNo = startLine + i;

    if (isMarkdownBody) {
      const fenceMatch = rawLine.match(/^[ \t]*(`{3,}|~{3,})/);
      if (fenceMatch) {
        const marker = fenceMatch[1];
        if (!inFence) {
          inFence = true;
          fenceChar = marker[0];
          fenceLen = marker.length;
        } else if (marker[0] === fenceChar && marker.length >= fenceLen && /^[ \t]*$/.test(rawLine.slice(fenceMatch[0].length))) {
          inFence = false;
          fenceChar = "";
          fenceLen = 0;
        }
        continue;
      }
      if (inFence) continue;
    }

    const targetText = isMarkdownBody ? stripInlineCodeSpans(rawLine) : rawLine;
    for (const { regex, label } of PLACEHOLDER_PATTERNS) {
      if (regex.test(targetText)) {
        findings.push({
          rule: "placeholder-remnant",
          severity: "Major",
          file,
          line: lineNo,
          message: `Unreplaced scaffolding placeholder detected (${label})`,
        });
        break;
      }
    }
  }
}

function toPosix(p) {
  return p.split(path.sep).join("/");
}

export function estimateTokens(text) {
  if (!text) return 0;
  let cjkCount = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (
      (code >= 0x3000 && code <= 0x303f) ||
      (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xff00 && code <= 0xffef)
    ) {
      cjkCount += 1;
    }
  }
  const nonCjkCount = text.length - cjkCount;
  return Math.ceil(cjkCount * 1.0 + nonCjkCount / 4);
}

function collectFilesAndDirs(rootDir, currentDir = rootDir, relPrefix = "", result = { files: new Set(), dirs: new Set() }) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      result.dirs.add(rel);
      collectFilesAndDirs(rootDir, full, rel, result);
    } else if (entry.isFile()) {
      result.files.add(rel);
    }
  }
  return result;
}

function iterateNonFenceLines(lines, startLine) {
  const out = [];
  let inFence = false;
  let fenceChar = "";
  let fenceLen = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
    const lineNo = startLine + i;
    const fenceMatch = rawLine.match(/^[ \t]*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!inFence) {
        inFence = true;
        fenceChar = marker[0];
        fenceLen = marker.length;
      } else if (
        marker[0] === fenceChar &&
        marker.length >= fenceLen &&
        /^[ \t]*$/.test(rawLine.slice(fenceMatch[0].length))
      ) {
        inFence = false;
        fenceChar = "";
        fenceLen = 0;
      }
      continue;
    }
    if (inFence) continue;
    out.push({ line: rawLine, lineNo });
  }
  return out;
}

function isExternalOrNonRelativeTarget(target) {
  if (!target) return true;
  if (target.startsWith("#")) return true;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(target)) return true; // http:, https:, mailto:, file:, C:\...
  if (target.startsWith("/") || target.startsWith("~") || target.startsWith("%") || target.startsWith("$")) return true;
  if (target.startsWith("\\\\")) return true; // UNC path
  return false;
}

function hasTemplatePlaceholder(target) {
  return /[<>{}*$%]|\.\.\./.test(target);
}

function cleanLinkTarget(rawTarget) {
  let target = rawTarget.trim();
  if (target.startsWith("<") && target.endsWith(">") && target.length > 2) {
    target = target.slice(1, -1).trim();
  } else {
    // Strip optional Markdown link title: path "title" or path 'title'
    const wsIdx = target.search(/\s/);
    if (wsIdx !== -1) {
      target = target.slice(0, wsIdx);
    }
  }
  // Strip fragment (#...) and query (?...)
  const hashIdx = target.indexOf("#");
  if (hashIdx !== -1) target = target.slice(0, hashIdx);
  const queryIdx = target.indexOf("?");
  if (queryIdx !== -1) target = target.slice(0, queryIdx);
  return target.trim();
}

function extractMarkdownLinks(line) {
  const results = [];
  const linkRegex = /!?\[[^\]]*\]\(([^)]+)\)/g;
  let match;
  while ((match = linkRegex.exec(line)) !== null) {
    const cleaned = cleanLinkTarget(match[1]);
    if (cleaned) {
      results.push({ raw: cleaned, kind: "markdown-link" });
    }
  }
  return results;
}

function extractBacktickPaths(line) {
  const results = [];
  // Remove markdown link destinations so only inline code spans are scanned cleanly
  const codeSpanRegex = /`([^`]+)`/g;
  let match;
  while ((match = codeSpanRegex.exec(line)) !== null) {
    const span = match[1].trim();
    if (!span) continue;

    // 1. Explicit package-root or ./ ../ relative paths inside inline code (including CLI invocations like `node scripts/foo.mjs <arg>`)
    const pkgPathRegex = /(?:^|[\s("'=])((?:\.{1,2}[/\\]|(?:references|scripts|assets)[/\\])[^\s'"`()<>|*]+)/g;
    let pMatch;
    let matchedInSpan = false;
    while ((pMatch = pkgPathRegex.exec(span)) !== null) {
      const token = pMatch[1].replace(/[.,;:!?]+$/, "");
      if (!token) continue;
      // Exclude leading prefix like `<dir>/scripts/...` (already excluded by boundary regex)
      matchedInSpan = true;
      results.push({ raw: token, kind: "backtick-path" });
    }

    // 2. Standalone relative Windows backslash path with file extension (e.g. `sub\helper.py` or `foo\bar.md`)
    if (!matchedInSpan && span.includes("\\") && !/\s/.test(span)) {
      if (
        !isExternalOrNonRelativeTarget(span) &&
        !hasTemplatePlaceholder(span) &&
        /^[A-Za-z0-9_.-]+(?:\\[A-Za-z0-9_.-]+)+$/.test(span) &&
        /\.[A-Za-z0-9]{1,8}$/.test(span)
      ) {
        results.push({ raw: span, kind: "backtick-path" });
      }
    }
  }
  return results;
}

function extractBareBackslashPaths(line) {
  // Catch relative Windows backslash paths even when written in plain prose outside backticks/links
  const stripped = line.replace(/`[^`]*`/g, "").replace(/!?\[[^\]]*\]\([^)]+\)/g, "");
  const results = [];
  const regex = /(?:^|[\s(\uff08])((?:\.{1,2}\\[^\s'"`()<>|\uff0c\u3002\uff1b\uff1a]+|(?:references|scripts|assets)\\[^\s'"`()<>|\uff0c\u3002\uff1b\uff1a]+))/g;
  let match;
  while ((match = regex.exec(stripped)) !== null) {
    const token = match[1].replace(/[.,;:!?]+$/, "");
    if (token) results.push({ raw: token, kind: "prose-backslash" });
  }
  return results;
}

function resolveTargetInsideSkill(skillDir, currentFileRel, rawTarget, kind) {
  const posixTarget = rawTarget.replace(/\\/g, "/");
  const isPkgRootPrefix = /^(?:references|scripts|assets)\//.test(posixTarget);
  const currentFileDir = path.dirname(path.join(skillDir, currentFileRel));
  // Backtick references like `references/b.md` or `scripts/run.mjs` written inside references/a.md
  // typically denote skill-root paths; standard Markdown links resolve relative to the current file.
  const baseDir = kind === "backtick-path" && isPkgRootPrefix ? skillDir : currentFileDir;
  const absResolved = path.resolve(baseDir, posixTarget);
  const relFromSkill = toPosix(path.relative(skillDir, absResolved));
  const insideSkill = relFromSkill !== "" && !relFromSkill.startsWith("..") && !path.isAbsolute(relFromSkill);
  return { absResolved, relFromSkill, insideSkill, posixTarget };
}

function targetExists(skillDir, resolvedInfo, allFiles, allDirs) {
  if (resolvedInfo.insideSkill) {
    const cleanRel = resolvedInfo.relFromSkill.replace(/\/+$/, "");
    return allFiles.has(cleanRel) || allDirs.has(cleanRel);
  }
  return fs.existsSync(resolvedInfo.absResolved);
}

function hasTableOfContents(lines) {
  const head = lines.slice(0, 40);
  let anchorLinkCount = 0;
  for (const line of head) {
    if (/^#{1,6}\s*(?:\u76ee\u5f55|\u7ae0\u8282\u5bfc\u822a|\u5185\u5bb9\u5bfc\u822a|\u5bfc\u822a|table\s+of\s+contents|contents|toc)\b/i.test(line.trim())) {
      return true;
    }
    if (/^\s*(?:\*\*|>\s*\*\*|>\s*)(?:\u76ee\u5f55|\u7ae0\u8282\u5bfc\u822a|table\s+of\s+contents|contents|toc)(?:\*\*|[:\uff1a])/i.test(line)) {
      return true;
    }
    const anchorMatches = line.match(/\[[^\]]+\]\(#[^)]+\)/g);
    if (anchorMatches) {
      anchorLinkCount += anchorMatches.length;
    }
  }
  return anchorLinkCount >= 2;
}

function collectSkillMdMentionedPaths(skillMdBodyLines, skillDir, allFiles) {
  const mentioned = new Set();
  const nonFence = iterateNonFenceLines(skillMdBodyLines, 1);

  for (const { line } of nonFence) {
    for (const item of extractMarkdownLinks(line)) {
      if (isExternalOrNonRelativeTarget(item.raw) || hasTemplatePlaceholder(item.raw)) continue;
      const info = resolveTargetInsideSkill(skillDir, "SKILL.md", item.raw, item.kind);
      if (info.insideSkill) {
        mentioned.add(info.relFromSkill.replace(/\/+$/, ""));
      }
    }
    for (const item of extractBacktickPaths(line)) {
      if (isExternalOrNonRelativeTarget(item.raw) || hasTemplatePlaceholder(item.raw)) continue;
      const info = resolveTargetInsideSkill(skillDir, "SKILL.md", item.raw, item.kind);
      if (info.insideSkill) {
        mentioned.add(info.relFromSkill.replace(/\/+$/, ""));
      }
    }
    // Also recognize explicit skill-relative path mentions inside command templates like `<skill-dir>/scripts/check_skill.mjs`
    for (const relFile of allFiles) {
      if (
        (relFile.startsWith("references/") || relFile.startsWith("scripts/") || relFile.startsWith("assets/")) &&
        line.includes(relFile)
      ) {
        mentioned.add(relFile);
      }
    }
  }

  return mentioned;
}

function scanMarkdownLinksAndPaths({
  skillDir,
  currentFileRel,
  lines,
  startLine,
  isInReferencesDir,
  allFiles,
  allDirs,
  findings,
}) {
  const seen = new Set();
  const addUnique = (finding, dedupeKey) => {
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    findings.push(finding);
  };

  const nonFence = iterateNonFenceLines(lines, startLine);
  for (const { line, lineNo } of nonFence) {
    const candidates = [
      ...extractMarkdownLinks(line),
      ...extractBacktickPaths(line),
      ...extractBareBackslashPaths(line),
    ];

    for (const item of candidates) {
      const rawTarget = item.raw;
      if (isExternalOrNonRelativeTarget(rawTarget)) continue;

      const hasBackslash = rawTarget.includes("\\");
      if (hasBackslash && !hasTemplatePlaceholder(rawTarget)) {
        addUnique(
          {
            rule: "windows-backslash-path",
            severity: "Major",
            file: currentFileRel,
            line: lineNo,
            message: `Relative path '${rawTarget}' uses Windows backslash '\\'; use forward slash '/' instead`,
          },
          `windows-backslash-path:${lineNo}:${rawTarget}`
        );
      }

      if (hasTemplatePlaceholder(rawTarget)) continue;
      // Skip bare directory references like `references/` or `scripts/` (not pointing to a concrete file)
      if (/[/\\]$/.test(rawTarget)) continue;

      const resolvedInfo = resolveTargetInsideSkill(skillDir, currentFileRel, rawTarget, item.kind);
      const exists = targetExists(skillDir, resolvedInfo, allFiles, allDirs);

      if (!exists) {
        addUnique(
          {
            rule: "broken-relative-link",
            severity: "Blocker",
            file: currentFileRel,
            line: lineNo,
            message: `Relative path target does not exist: '${rawTarget}'`,
          },
          `broken-relative-link:${lineNo}:${resolvedInfo.posixTarget}`
        );
      }

      // Check cross-links for files inside references/
      if (isInReferencesDir && resolvedInfo.insideSkill) {
        const targetRel = resolvedInfo.relFromSkill.replace(/\/+$/, "");
        if (targetRel.startsWith("references/") && targetRel !== currentFileRel) {
          addUnique(
            {
              rule: "nested-reference",
              severity: "Major",
              file: currentFileRel,
              line: lineNo,
              message: `Following '${targetRel}' costs an extra read. Link required material from SKILL.md. Keep optional cross-links when both files are easy to find`,
            },
            `nested-reference:${lineNo}:${targetRel}`
          );
        }
      }
    }
  }
}

export function checkSkill(skillDirInput) {
  const resolvedDir = path.resolve(skillDirInput);
  const dirBasename = path.basename(resolvedDir);
  const findings = [];
  const metrics = {
    skillMdTotalLines: 0,
    skillMdBodyLines: 0,
    estimatedBodyTokens: 0,
    referenceFiles: 0,
    scriptFiles: 0,
    assetFiles: 0,
  };

  let rootEntries;
  try {
    rootEntries = fs.readdirSync(resolvedDir, { withFileTypes: true });
  } catch (err) {
    return {
      ioError: {
        code: "IO_ERROR",
        message: `Failed to read directory ${resolvedDir}: ${err.message}`,
      },
    };
  }

  let allFiles;
  let allDirs;
  try {
    const collected = collectFilesAndDirs(resolvedDir);
    allFiles = collected.files;
    allDirs = collected.dirs;
  } catch (err) {
    return {
      ioError: {
        code: "IO_ERROR",
        message: `Failed to traverse directory ${resolvedDir}: ${err.message}`,
      },
    };
  }

  const referenceFileList = [];
  const scriptFileList = [];
  const assetFileList = [];
  for (const rel of allFiles) {
    if (rel.startsWith("references/")) referenceFileList.push(rel);
    else if (rel.startsWith("scripts/")) scriptFileList.push(rel);
    else if (rel.startsWith("assets/")) assetFileList.push(rel);
  }
  metrics.referenceFiles = referenceFileList.length;
  metrics.scriptFiles = scriptFileList.length;
  metrics.assetFiles = assetFileList.length;

  let hasExactSkillMd = false;
  for (const entry of rootEntries) {
    const entryName = entry.name;
    const lowerName = entryName.toLowerCase();

    if (entryName === "SKILL.md" && entry.isFile()) {
      hasExactSkillMd = true;
      continue;
    }

    if (STANDARD_ROOT_DIRS.has(entryName) && entry.isDirectory()) {
      continue;
    }

    if (entry.isFile() && DISALLOWED_AUX_FILES.has(lowerName)) {
      findings.push({
        rule: "disallowed-aux-file",
        severity: "Major",
        file: entryName,
        line: null,
        message: `Root documentation ${entryName} may duplicate instructions. Keep it only if it serves a distinct audience`,
      });
      continue;
    }

    const isDir = entry.isDirectory();
    let detail = isDir ? `Non-Open Spec root directory: ${entryName}/` : `Non-Open Spec root file: ${entryName}`;
    if (isDir && entryName === "agents") {
      const openaiYaml = path.join(resolvedDir, "agents", "openai.yaml");
      if (fs.existsSync(openaiYaml)) {
        detail = `Non-Open Spec root directory: agents/ (detected OpenAI Codex host extension agents/openai.yaml)`;
      }
    }
    findings.push({
      rule: "non-standard-entry",
      severity: "Info",
      file: entryName,
      line: null,
      message: detail,
    });
  }

  let parsedName = null;

  if (!hasExactSkillMd) {
    findings.push({
      rule: "skill-md-missing",
      severity: "Blocker",
      file: "SKILL.md",
      line: null,
      message: "Required file SKILL.md is missing from the target root directory (filename must be exact uppercase)",
    });
  } else {
    let rawSkillMd;
    try {
      rawSkillMd = fs.readFileSync(path.join(resolvedDir, "SKILL.md"), "utf8");
    } catch (err) {
      return {
        ioError: {
          code: "IO_ERROR",
          message: `Failed to read SKILL.md: ${err.message}`,
        },
      };
    }

    const fm = parseFrontmatter(rawSkillMd);
    if (!fm.ok) {
      findings.push({
        rule: fm.error.incomplete ? "frontmatter-incomplete" : "frontmatter-invalid",
        severity: "Blocker",
        file: "SKILL.md",
        line: fm.error.line,
        message: fm.error.message,
      });
    } else {
      const bodyText = fm.bodyLines.join("\n");
      metrics.skillMdTotalLines = fm.totalLines;
      metrics.skillMdBodyLines = fm.bodyLines.length;
      metrics.estimatedBodyTokens = estimateTokens(bodyText);

      // Body budget thresholds
      if (metrics.skillMdBodyLines >= 500) {
        findings.push({
          rule: "body-lines-major",
          severity: "Major",
          file: "SKILL.md",
          line: fm.bodyStartLine,
          message: `SKILL.md body has ${metrics.skillMdBodyLines} lines (>= 500-line guideline); split details into references/ via progressive disclosure`,
        });
      } else if (metrics.skillMdBodyLines >= 301) {
        findings.push({
          rule: "body-lines-minor",
          severity: "Minor",
          file: "SKILL.md",
          line: fm.bodyStartLine,
          message: `SKILL.md body has ${metrics.skillMdBodyLines} lines (301-499 line advisory range); consider moving low-frequency details into references/`,
        });
      }

      if (metrics.estimatedBodyTokens >= 5000) {
        findings.push({
          rule: "body-tokens-major",
          severity: "Major",
          file: "SKILL.md",
          line: fm.bodyStartLine,
          message: `SKILL.md body is estimated at ~${metrics.estimatedBodyTokens} tokens (>= 5,000-token guideline); trim or split into references/`,
        });
      }

      const { data, typedData, keyLines } = fm;

      // 1. Validate frontmatter keys (Open Spec vs Host Extension vs Unknown)
      for (const key of Object.keys(data)) {
        if (OPEN_SPEC_KEYS.has(key)) continue;
        if (KNOWN_HOST_EXTENSION_KEYS.has(key)) {
          findings.push({
            rule: "frontmatter-host-extension",
            severity: "Info",
            file: "SKILL.md",
            line: keyLines[key] ?? 1,
            message: `Host-extension frontmatter key '${key}' detected (non-Open Spec key; other hosts may ignore or reject it)`,
          });
        } else {
          findings.push({
            rule: "frontmatter-unknown-key",
            severity: "Major",
            file: "SKILL.md",
            line: keyLines[key] ?? 1,
            message: `Unknown frontmatter key '${key}' (neither an Open Spec standard key nor a known host extension)`,
          });
        }
      }

      // 2. Validate name
      if (!Object.prototype.hasOwnProperty.call(data, "name") || typeof data.name !== "string" || data.name.trim() === "") {
        findings.push({
          rule: "name-invalid",
          severity: "Blocker",
          file: "SKILL.md",
          line: keyLines.name ?? 1,
          message: "Frontmatter is missing required field 'name' or its value is not a non-empty string",
        });
      } else {
        const nameStr = data.name.trim();
        parsedName = nameStr;
        const nfkcName = nameStr.normalize("NFKC");
        const nfkcDir = dirBasename.normalize("NFKC");

        if (nfkcName.length > 64 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(nfkcName)) {
          findings.push({
            rule: "name-invalid",
            severity: "Blocker",
            file: "SKILL.md",
            line: keyLines.name,
            message: `Invalid name '${nameStr}': must be 1-64 characters using lowercase letters, digits, and single hyphens, without leading or trailing '-'`,
          });
        }

        if (nfkcName !== nfkcDir) {
          findings.push({
            rule: "name-dir-mismatch",
            severity: "Blocker",
            file: "SKILL.md",
            line: keyLines.name,
            message: `name '${nameStr}' does not match parent directory name '${dirBasename}'`,
          });
        }
      }

      // 3. Validate description
      if (
        !Object.prototype.hasOwnProperty.call(data, "description") ||
        typeof data.description !== "string" ||
        data.description.trim() === ""
      ) {
        findings.push({
          rule: "description-missing",
          severity: "Blocker",
          file: "SKILL.md",
          line: keyLines.description ?? 1,
          message: "Frontmatter is missing required field 'description' or its value is not a non-empty string",
        });
      } else {
        const desc = data.description.trim();
        if (desc.length > 1024) {
          findings.push({
            rule: "description-too-long",
            severity: "Blocker",
            file: "SKILL.md",
            line: keyLines.description,
            message: `description length is ${desc.length} characters, exceeding the 1,024-character limit`,
          });
        }
      }

      // 4. Validate optional compatibility
      if (Object.prototype.hasOwnProperty.call(data, "compatibility")) {
        const compat = data.compatibility;
        if (typeof compat !== "string" || compat.trim().length === 0 || compat.length > 500) {
          findings.push({
            rule: "compatibility-invalid",
            severity: "Major",
            file: "SKILL.md",
            line: keyLines.compatibility,
            message:
              typeof compat !== "string"
                ? "compatibility must be a string"
                : compat.trim().length === 0
                  ? "compatibility must not be an empty string"
                  : `compatibility length is ${compat.length} characters, exceeding the 500-character limit`,
          });
        }
      }

      // 4b. Validate optional metadata (Open Spec: string-to-string mapping)
      if (typedData.has("metadata")) {
        const meta = typedData.get("metadata");
        if (!(meta instanceof Map)) {
          findings.push({
            rule: "metadata-invalid",
            severity: "Major",
            file: "SKILL.md",
            line: keyLines.metadata,
            message: 'metadata must be a YAML mapping of string keys to string values (e.g. metadata: { version: "1" })',
          });
        } else {
          const badKeys = [];
          const badValues = [];
          for (const [k, v] of meta.entries()) {
            if (typeof k !== "string") {
              badKeys.push(String(k));
            }
            if (typeof v !== "string") {
              const valDesc = v === null ? "null" : Array.isArray(v) ? "array" : v instanceof Map ? "mapping" : typeof v;
              badValues.push(`${String(k)} (${valDesc})`);
            }
          }
          if (badKeys.length > 0 || badValues.length > 0) {
            const parts = [];
            if (badKeys.length > 0) parts.push(`non-string keys: ${badKeys.join(", ")}`);
            if (badValues.length > 0) parts.push(`non-string values for ${badValues.join(", ")}`);
            findings.push({
              rule: "metadata-invalid",
              severity: "Major",
              file: "SKILL.md",
              line: keyLines.metadata,
              message: `metadata must map string keys to string values (${parts.join("; ")}); quote non-string scalars such as "1"`,
            });
          }
        }
      }

      // 4c. Validate optional allowed-tools (Open Spec: space-delimited string)
      if (typedData.has("allowed-tools")) {
        const allowed = typedData.get("allowed-tools");
        let allowedErr = null;
        if (typeof allowed !== "string") {
          allowedErr = "allowed-tools must be a space-delimited string (e.g. allowed-tools: Read Write), not a YAML list or other type";
        } else if (allowed.trim().length === 0) {
          allowedErr = "allowed-tools must not be an empty string; provide space-delimited tool names or omit the field";
        } else if (/[^\S ]/.test(allowed)) {
          allowedErr = "allowed-tools must be a single-line space-delimited string (e.g. allowed-tools: Read Write), without newlines or tabs";
        } else if (hasTopLevelToolDelimiter(allowed)) {
          allowedErr = "allowed-tools must be space-delimited (e.g. allowed-tools: Read Write), not comma- or semicolon-delimited";
        }
        if (allowedErr) {
          findings.push({
            rule: "allowed-tools-invalid",
            severity: "Major",
            file: "SKILL.md",
            line: keyLines["allowed-tools"],
            message: allowedErr,
          });
        }
      }

      // 5. Check placeholder remnants in frontmatter and body
      const fmRawText = fm.lines.slice(1, fm.closeLine - 1).join("\n");
      scanPlaceholdersInText(fmRawText, "SKILL.md", 2, false, findings);
      scanPlaceholdersInText(bodyText, "SKILL.md", fm.bodyStartLine, true, findings);

      // 6. Link & path integrity in SKILL.md
      scanMarkdownLinksAndPaths({
        skillDir: resolvedDir,
        currentFileRel: "SKILL.md",
        lines: fm.bodyLines,
        startLine: fm.bodyStartLine,
        isInReferencesDir: false,
        allFiles,
        allDirs,
        findings,
      });

      // 7. Progressive disclosure checks for references/, scripts/, assets/
      const mentionedBySkillMd = collectSkillMdMentionedPaths(fm.bodyLines, resolvedDir, allFiles);

      for (const refRel of referenceFileList) {
        if (!mentionedBySkillMd.has(refRel)) {
          findings.push({
            rule: "orphan-reference",
            severity: "Major",
            file: refRel,
            line: null,
            message: `Readers may miss '${refRel}'. Link it from SKILL.md unless a conditional route already leads there`,
          });
        }

        if (refRel.toLowerCase().endsWith(".md")) {
          let refContent;
          try {
            refContent = fs.readFileSync(path.join(resolvedDir, refRel), "utf8");
          } catch (err) {
            return {
              ioError: {
                code: "IO_ERROR",
                message: `Failed to read reference file ${refRel}: ${err.message}`,
              },
            };
          }
          const refRawLines = (refContent.charCodeAt(0) === 0xfeff ? refContent.slice(1) : refContent).split(/\r?\n/);
          const refLines =
            refRawLines.length > 0 && refRawLines[refRawLines.length - 1] === ""
              ? refRawLines.slice(0, -1)
              : refRawLines;

          scanMarkdownLinksAndPaths({
            skillDir: resolvedDir,
            currentFileRel: refRel,
            lines: refLines,
            startLine: 1,
            isInReferencesDir: true,
            allFiles,
            allDirs,
            findings,
          });

          scanPlaceholdersInText(refLines.join("\n"), refRel, 1, true, findings);

          if (refLines.length > 100 && !hasTableOfContents(refLines)) {
            findings.push({
              rule: "long-reference-no-toc",
              severity: "Minor",
              file: refRel,
              line: 1,
              message: `Long reference file '${refRel}' has ${refLines.length} lines (> 100 lines) with no Table of Contents detected in the first 40 lines. Add one for quick lookup unless readers need the whole file in order`,
            });
          }
        }
      }

      for (const resRel of [...scriptFileList, ...assetFileList]) {
        if (!mentionedBySkillMd.has(resRel)) {
          findings.push({
            rule: "unreferenced-resource",
            severity: "Info",
            file: resRel,
            line: null,
            message: `Resource file '${resRel}' is not directly mentioned in SKILL.md (ignore if it is an internal helper module)`,
          });
        }
      }
    }
  }

  findings.sort((a, b) => {
    const sevDiff = (SEVERITY_ORDER[a.severity] ?? 99) - (SEVERITY_ORDER[b.severity] ?? 99);
    if (sevDiff !== 0) return sevDiff;
    if (a.file !== b.file) return a.file.localeCompare(b.file);
    const aLine = a.line === null ? Number.MAX_SAFE_INTEGER : a.line;
    const bLine = b.line === null ? Number.MAX_SAFE_INTEGER : b.line;
    if (aLine !== bLine) return aLine - bLine;
    return a.rule.localeCompare(b.rule);
  });

  const counts = { Blocker: 0, Major: 0, Minor: 0, Info: 0 };
  for (const f of findings) {
    f.source = ruleSource(f.rule);
    if (Object.prototype.hasOwnProperty.call(counts, f.severity)) {
      counts[f.severity] += 1;
    }
  }

  return {
    report: {
      skillDir: resolvedDir,
      name: parsedName,
      metrics,
      counts,
      findings,
      passed: counts.Blocker === 0,
    },
  };
}

function formatHumanReport(report) {
  const lines = [];
  const status = report.passed ? "PASS" : "FAIL";
  lines.push(`Skill Static Check [${status}]`);
  lines.push(`Directory: ${report.skillDir}`);
  lines.push(`Name: ${report.name ?? "(unresolved)"}`);
  lines.push(
    `Metrics: SKILL.md ${report.metrics.skillMdTotalLines} total lines (${report.metrics.skillMdBodyLines} body lines, ~${report.metrics.estimatedBodyTokens} estimated tokens) | references: ${report.metrics.referenceFiles}, scripts: ${report.metrics.scriptFiles}, assets: ${report.metrics.assetFiles}`
  );
  lines.push(
    `Counts: Blocker=${report.counts.Blocker}, Major=${report.counts.Major}, Minor=${report.counts.Minor}, Info=${report.counts.Info}`
  );

  if (report.findings.length === 0) {
    lines.push("Findings: None — passes Open Spec static checks.");
  } else {
    lines.push("");
    lines.push("Findings:");
    for (const f of report.findings) {
      const loc = f.line !== null ? `${f.file}:${f.line}` : f.file;
      lines.push(`  [${f.severity}] (${f.rule}) [${f.source}] ${loc} — ${f.message}`);
    }
  }
  return lines.join("\n");
}

function outputCliError(code, message, jsonMode) {
  if (jsonMode) {
    process.stdout.write(`${JSON.stringify({ error: { code, message }, passed: false }, null, 2)}\n`);
  } else {
    process.stderr.write(`Error [${code}]: ${message}\n`);
    if (code === "INVALID_ARGS" || code === "UNKNOWN_OPTION") {
      process.stderr.write(`\n${USAGE_TEXT}\n`);
    }
  }
}

export function runCli(argv) {
  const jsonMode = argv.includes("--json");
  let helpMode = false;
  const positional = [];

  for (const arg of argv) {
    if (arg === "--help" || arg === "-h") {
      helpMode = true;
    } else if (arg === "--json") {
      // handled
    } else if (arg.startsWith("-")) {
      outputCliError("UNKNOWN_OPTION", `Unknown option: ${arg}`, jsonMode);
      return 1;
    } else {
      positional.push(arg);
    }
  }

  if (helpMode) {
    process.stdout.write(`${USAGE_TEXT}\n`);
    return 0;
  }

  if (positional.length === 0) {
    outputCliError("INVALID_ARGS", "Missing required argument <skill-dir>", jsonMode);
    return 1;
  }

  if (positional.length > 1) {
    outputCliError("INVALID_ARGS", `Expected exactly 1 <skill-dir> argument, received ${positional.length}`, jsonMode);
    return 1;
  }

  const targetPath = path.resolve(positional[0]);
  let stat;
  try {
    stat = fs.statSync(targetPath);
  } catch (err) {
    if (err && (err.code === "ENOENT" || err.code === "ENOTDIR")) {
      outputCliError("PATH_NOT_FOUND", `Target path does not exist: ${targetPath}`, jsonMode);
    } else {
      outputCliError("IO_ERROR", `Failed to access target path ${targetPath}: ${err.message}`, jsonMode);
    }
    return 1;
  }

  if (!stat.isDirectory()) {
    outputCliError("NOT_A_DIRECTORY", `Target path is not a directory: ${targetPath}`, jsonMode);
    return 1;
  }

  const result = checkSkill(targetPath);
  if (result.ioError) {
    outputCliError(result.ioError.code, result.ioError.message, jsonMode);
    return 1;
  }

  const { report } = result;
  if (jsonMode) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    process.stdout.write(`${formatHumanReport(report)}\n`);
  }

  return report.passed ? 0 : 1;
}

const isMain = (() => {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  }
})();
if (isMain) {
  try {
    const code = runCli(process.argv.slice(2));
    process.exit(code);
  } catch (err) {
    const jsonMode = process.argv.slice(2).includes("--json");
    outputCliError("IO_ERROR", `Unexpected error while running static check: ${err instanceof Error ? err.message : String(err)}`, jsonMode);
    process.exit(1);
  }
}
