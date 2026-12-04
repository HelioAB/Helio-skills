#!/usr/bin/env node
/**
 * check_skill.mjs — 零依赖 Agent Skills Open Spec 静态检查脚本
 *
 * 运行时要求: Node.js >= 18 ESM，零外部依赖，跨平台兼容 Windows / macOS / Linux。
 * 用法:
 *   node scripts/check_skill.mjs <skill-dir> [--json] [--help]
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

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

const RESERVED_NAME_WORDS = ["anthropic", "claude"];

const PLACEHOLDER_PATTERNS = [
  { regex: /\[TODO(?:[:\s\]])/i, label: "[TODO:...]" },
  { regex: /__[A-Z0-9_]*PLACEHOLDER[A-Z0-9_]*__/i, label: "__PLACEHOLDER__" },
  { regex: /__TODO__/i, label: "__TODO__" },
  { regex: /\b(?:TODO|FIXME)\s*:\s*Replace\b/i, label: "TODO: Replace" },
  { regex: /\[INSERT\s+[^\]]+\]/i, label: "[INSERT ...]" },
];

const USAGE_TEXT = `用法:
  node scripts/check_skill.mjs <skill-dir> [--json] [--help]

参数:
  <skill-dir>   待检查的 skill 根目录路径（须包含 SKILL.md）

选项:
  --json        以 JSON 格式输出结构化检查报告
  --help, -h    显示本帮助信息

退出码:
  0             目标目录有效且 Blocker 计数为 0（即使存在 Major / Minor / Info）
  1             存在至少 1 条 Blocker，或 CLI 参数 / 目标路径非法`;

function stripInlineComment(text) {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "'" && !inDouble) {
      if (inSingle && text[i + 1] === "'") {
        i += 1;
        continue;
      }
      inSingle = !inSingle;
    } else if (ch === '"' && !inSingle) {
      if (inDouble && ch === '"' && text[i - 1] === "\\") {
        continue;
      }
      inDouble = !inDouble;
    } else if (ch === "#" && !inSingle && !inDouble) {
      if (i === 0 || /\s/.test(text[i - 1])) {
        return text.slice(0, i).trimEnd();
      }
    }
  }
  return text.trimEnd();
}

function parseQuotedString(trimmed, lineNo) {
  const quote = trimmed[0];
  if (quote === '"') {
    let result = "";
    let i = 1;
    let closed = false;
    while (i < trimmed.length) {
      const ch = trimmed[i];
      if (ch === "\\") {
        if (i + 1 >= trimmed.length) {
          return { error: { line: lineNo, message: `第 ${lineNo} 行双引号字符串转义未闭合` } };
        }
        const next = trimmed[i + 1];
        if (next === "n") result += "\n";
        else if (next === "r") result += "\r";
        else if (next === "t") result += "\t";
        else if (next === '"') result += '"';
        else if (next === "\\") result += "\\";
        else result += next;
        i += 2;
        continue;
      }
      if (ch === '"') {
        closed = true;
        i += 1;
        break;
      }
      result += ch;
      i += 1;
    }
    if (!closed) {
      return { error: { line: lineNo, message: `第 ${lineNo} 行双引号字符串未闭合` } };
    }
    const trailing = trimmed.slice(i).trim();
    if (trailing && !trailing.startsWith("#")) {
      return { error: { line: lineNo, message: `第 ${lineNo} 行双引号字符串后存在多余内容: ${trailing}` } };
    }
    return { value: result };
  }

  if (quote === "'") {
    let result = "";
    let i = 1;
    let closed = false;
    while (i < trimmed.length) {
      const ch = trimmed[i];
      if (ch === "'") {
        if (trimmed[i + 1] === "'") {
          result += "'";
          i += 2;
          continue;
        }
        closed = true;
        i += 1;
        break;
      }
      result += ch;
      i += 1;
    }
    if (!closed) {
      return { error: { line: lineNo, message: `第 ${lineNo} 行单引号字符串未闭合` } };
    }
    const trailing = trimmed.slice(i).trim();
    if (trailing && !trailing.startsWith("#")) {
      return { error: { line: lineNo, message: `第 ${lineNo} 行单引号字符串后存在多余内容: ${trailing}` } };
    }
    return { value: result };
  }

  return null;
}

function coercePlainScalar(text) {
  if (text === "" || text === "null" || text === "~") return null;
  if (text === "true") return true;
  if (text === "false") return false;
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(text)) {
    const num = Number(text);
    if (Number.isFinite(num)) return num;
  }
  return text;
}

function parseFlowSequence(trimmed, lineNo) {
  if (!trimmed.endsWith("]")) {
    return { error: { line: lineNo, message: `第 ${lineNo} 行行内列表 '[' 未闭合` } };
  }
  const inner = trimmed.slice(1, -1).trim();
  if (!inner) return { value: [] };
  const items = [];
  let buf = "";
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      buf += ch;
    } else if (ch === '"' && !inSingle && inner[i - 1] !== "\\") {
      inDouble = !inDouble;
      buf += ch;
    } else if (ch === "," && !inSingle && !inDouble) {
      const parsed = parseInlineScalar(buf.trim(), lineNo);
      if (parsed.error) return parsed;
      items.push(parsed.value);
      buf = "";
    } else {
      buf += ch;
    }
  }
  if (inSingle || inDouble) {
    return { error: { line: lineNo, message: `第 ${lineNo} 行行内列表存在未闭合引号` } };
  }
  if (buf.trim() !== "") {
    const parsed = parseInlineScalar(buf.trim(), lineNo);
    if (parsed.error) return parsed;
    items.push(parsed.value);
  }
  return { value: items };
}

function parseFlowMapping(trimmed, lineNo) {
  if (!trimmed.endsWith("}")) {
    return { error: { line: lineNo, message: `第 ${lineNo} 行行内映射 '{' 未闭合` } };
  }
  const inner = trimmed.slice(1, -1).trim();
  if (!inner) return { value: {} };
  const obj = {};
  let buf = "";
  let inSingle = false;
  let inDouble = false;
  const entries = [];
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      buf += ch;
    } else if (ch === '"' && !inSingle && inner[i - 1] !== "\\") {
      inDouble = !inDouble;
      buf += ch;
    } else if (ch === "," && !inSingle && !inDouble) {
      entries.push(buf.trim());
      buf = "";
    } else {
      buf += ch;
    }
  }
  if (inSingle || inDouble) {
    return { error: { line: lineNo, message: `第 ${lineNo} 行行内映射存在未闭合引号` } };
  }
  if (buf.trim()) entries.push(buf.trim());

  for (const entry of entries) {
    const colonIdx = entry.indexOf(":");
    if (colonIdx === -1) {
      return { error: { line: lineNo, message: `第 ${lineNo} 行行内映射项缺少 ':'` } };
    }
    const k = entry.slice(0, colonIdx).trim();
    const vRaw = entry.slice(colonIdx + 1).trim();
    if (!k) {
      return { error: { line: lineNo, message: `第 ${lineNo} 行行内映射键为空` } };
    }
    const parsedVal = parseInlineScalar(vRaw, lineNo);
    if (parsedVal.error) return parsedVal;
    obj[k] = parsedVal.value;
  }
  return { value: obj };
}

function parseInlineScalar(raw, lineNo) {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null };
  if (trimmed[0] === '"' || trimmed[0] === "'") {
    return parseQuotedString(trimmed, lineNo);
  }
  const withoutComment = stripInlineComment(trimmed);
  if (withoutComment.startsWith("[")) {
    return parseFlowSequence(withoutComment, lineNo);
  }
  if (withoutComment.startsWith("{")) {
    return parseFlowMapping(withoutComment, lineNo);
  }
  return { value: coercePlainScalar(withoutComment) };
}

function parseBlockScalarHeader(trimmed) {
  const match = trimmed.match(/^([|>])(?:([+-])([1-9])?|([1-9])([+-])?)?(?:[ \t]+#.*)?$/);
  if (!match) return null;
  const style = match[1];
  const chomp = match[2] || match[5] || "clip";
  const indentDigit = match[3] || match[4];
  const explicitIndent = indentDigit ? Number(indentDigit) : null;
  return { style, chomp, explicitIndent };
}

function readBlockScalar(lines, startIdx, endIdx, parentIndent, header) {
  let blockIndent = header.explicitIndent !== null ? parentIndent + header.explicitIndent : null;
  const collected = [];
  let idx = startIdx;

  while (idx < endIdx) {
    const line = lines[idx];
    const lineNo = idx + 1;
    if (/^[ \t]*$/.test(line)) {
      collected.push({ blank: true, raw: line, lineNo });
      idx += 1;
      continue;
    }

    const leadingMatch = line.match(/^([ \t]*)/);
    const leading = leadingMatch ? leadingMatch[1] : "";
    const spaces = line.match(/^( *)/)[1].length;

    if (spaces <= parentIndent && !leading.startsWith("\t")) {
      break;
    }
    if (leading.includes("\t")) {
      const firstTab = leading.indexOf("\t");
      if (blockIndent === null || firstTab < blockIndent) {
        return { error: { line: lineNo, message: `第 ${lineNo} 行块字符串缩进使用了非法 Tab 字符` } };
      }
    }

    if (blockIndent === null) {
      blockIndent = spaces;
    } else if (spaces < blockIndent) {
      return {
        error: {
          line: lineNo,
          message: `第 ${lineNo} 行块字符串缩进不足（期望至少 ${blockIndent} 个空格，实际 ${spaces} 个）`,
        },
      };
    }

    collected.push({
      blank: false,
      indent: spaces,
      text: line.slice(blockIndent),
      lineNo,
    });
    idx += 1;
  }

  let trailingBlankCount = 0;
  while (collected.length > 0 && collected[collected.length - 1].blank) {
    collected.pop();
    trailingBlankCount += 1;
  }

  let content = "";
  if (collected.length > 0) {
    if (header.style === "|") {
      content = collected
        .map((entry) => {
          if (entry.blank) {
            return blockIndent !== null && entry.raw.length > blockIndent
              ? entry.raw.slice(blockIndent)
              : "";
          }
          return entry.text;
        })
        .join("\n");
    } else {
      // YAML folded scalar (>)
      const parts = [];
      for (let i = 0; i < collected.length; i += 1) {
        const cur = collected[i];
        if (cur.blank) {
          parts.push({ type: "blank" });
        } else {
          parts.push({
            type: cur.indent > blockIndent ? "more" : "normal",
            text: cur.text,
          });
        }
      }

      let out = "";
      let i = 0;
      while (i < parts.length) {
        const cur = parts[i];
        if (cur.type === "blank") {
          let blankRun = 0;
          while (i < parts.length && parts[i].type === "blank") {
            blankRun += 1;
            i += 1;
          }
          if (out.length === 0) {
            out += "\n".repeat(blankRun);
          } else {
            const next = parts[i];
            if (next && next.type === "more") {
              out += "\n".repeat(blankRun + 1);
            } else {
              out += "\n".repeat(blankRun);
            }
          }
          continue;
        }

        if (out.length > 0 && !out.endsWith("\n")) {
          const prev = parts[i - 1];
          if (prev && prev.type === "normal" && cur.type === "normal") {
            out += " ";
          } else {
            out += "\n";
          }
        }
        out += cur.text;
        i += 1;
      }
      content = out;
    }

    if (header.chomp === "-") {
      // strip trailing newlines
    } else if (header.chomp === "+") {
      content += "\n" + "\n".repeat(trailingBlankCount);
    } else {
      content += "\n";
    }
  } else if (header.chomp === "+" && trailingBlankCount > 0) {
    content = "\n".repeat(trailingBlankCount);
  }

  return { value: content, nextIdx: idx };
}

/**
 * 零依赖 YAML frontmatter 解析器
 * 支持：单/双引号标量、| / |- / > / >- 多行块、一层嵌套映射（如 metadata）、简单列表与 LF/CRLF。
 */
export function parseFrontmatter(rawContent) {
  const normalized = rawContent.charCodeAt(0) === 0xfeff ? rawContent.slice(1) : rawContent;
  const lines = normalized.split(/\r?\n/);

  if (lines.length === 0 || !/^---[ \t]*$/.test(lines[0])) {
    return {
      ok: false,
      error: { line: 1, message: "SKILL.md 必须以第 1 行的 '---' YAML frontmatter 分隔符开头" },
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
      error: { line: 1, message: "YAML frontmatter 缺少闭合分隔符 '---'（起始于第 1 行）" },
      lines,
    };
  }

  const data = {};
  const keyLines = {};
  let hasAnyKey = false;
  let idx = 1;

  while (idx < closeIdx) {
    const line = lines[idx];
    const lineNo = idx + 1;

    if (/^[ \t]*$/.test(line) || /^[ \t]*#/.test(line)) {
      idx += 1;
      continue;
    }

    if (/^\t/.test(line)) {
      return {
        ok: false,
        error: { line: lineNo, message: `第 ${lineNo} 行 frontmatter 不允许使用 Tab 缩进` },
        lines,
      };
    }

    if (/^ +/.test(line)) {
      return {
        ok: false,
        error: { line: lineNo, message: `第 ${lineNo} 行存在意外缩进（缺少上级键）` },
        lines,
      };
    }

    if (/^-(\s|$)/.test(line)) {
      return {
        ok: false,
        error: { line: lineNo, message: `第 ${lineNo} 行 frontmatter 顶层必须是键值映射而非列表` },
        lines,
      };
    }

    const keyMatch = line.match(/^([A-Za-z0-9_.-]+)[ \t]*:(.*)$/);
    if (!keyMatch) {
      return {
        ok: false,
        error: { line: lineNo, message: `第 ${lineNo} 行 YAML 语法错误，无法解析为 'key: value' 映射项` },
        lines,
      };
    }

    const key = keyMatch[1];
    const rawRest = keyMatch[2];

    if (Object.prototype.hasOwnProperty.call(data, key)) {
      return {
        ok: false,
        error: { line: lineNo, message: `第 ${lineNo} 行 frontmatter 键 '${key}' 重复定义` },
        lines,
      };
    }

    hasAnyKey = true;
    keyLines[key] = lineNo;
    const trimmedRest = rawRest.trim();

    // Case 1: Block scalar (|, |-, |+, >, >-, >+)
    const blockHeader = parseBlockScalarHeader(trimmedRest);
    if (blockHeader) {
      const blockRes = readBlockScalar(lines, idx + 1, closeIdx, 0, blockHeader);
      if (blockRes.error) {
        return { ok: false, error: blockRes.error, lines };
      }
      data[key] = blockRes.value;
      idx = blockRes.nextIdx;
      continue;
    }

    // Case 2: Empty rest (nested mapping, sequence, or null)
    if (!trimmedRest || trimmedRest.startsWith("#")) {
      let lookAhead = idx + 1;
      while (lookAhead < closeIdx && (/^[ \t]*$/.test(lines[lookAhead]) || /^[ \t]*#/.test(lines[lookAhead]))) {
        lookAhead += 1;
      }

      if (lookAhead >= closeIdx) {
        data[key] = null;
        idx = lookAhead;
        continue;
      }

      const nextLine = lines[lookAhead];
      const nextLineNo = lookAhead + 1;
      if (/^\t/.test(nextLine)) {
        return {
          ok: false,
          error: { line: nextLineNo, message: `第 ${nextLineNo} 行缩进使用了非法 Tab 字符` },
          lines,
        };
      }

      const childIndent = nextLine.match(/^( *)/)[1].length;
      if (childIndent === 0) {
        data[key] = null;
        idx = lookAhead;
        continue;
      }

      const trimmedChild = nextLine.slice(childIndent);
      if (/^-(\s|$)/.test(trimmedChild)) {
        // Parse sequence
        const list = [];
        let cur = lookAhead;
        while (cur < closeIdx) {
          const l = lines[cur];
          const curLineNo = cur + 1;
          if (/^[ \t]*$/.test(l) || /^[ \t]*#/.test(l)) {
            cur += 1;
            continue;
          }
          if (/^\t/.test(l)) {
            return { ok: false, error: { line: curLineNo, message: `第 ${curLineNo} 行缩进使用了非法 Tab 字符` }, lines };
          }
          const ind = l.match(/^( *)/)[1].length;
          if (ind === 0) break;
          if (ind !== childIndent) {
            return {
              ok: false,
              error: { line: curLineNo, message: `第 ${curLineNo} 行列表项缩进不一致（期望 ${childIndent}，实际 ${ind}）` },
              lines,
            };
          }
          const itemMatch = l.slice(ind).match(/^-(?:[ \t]+(.*))?$/);
          if (!itemMatch) {
            return {
              ok: false,
              error: { line: curLineNo, message: `第 ${curLineNo} 行列表语法错误，缺少 '-' 前缀` },
              lines,
            };
          }
          const parsedItem = parseInlineScalar(itemMatch[1] ?? "", curLineNo);
          if (parsedItem.error) return { ok: false, error: parsedItem.error, lines };
          list.push(parsedItem.value);
          cur += 1;
        }
        data[key] = list;
        idx = cur;
        continue;
      }

      // Parse 1-level nested mapping (e.g. metadata:)
      const nested = {};
      let cur = lookAhead;
      while (cur < closeIdx) {
        const l = lines[cur];
        const curLineNo = cur + 1;
        if (/^[ \t]*$/.test(l) || /^[ \t]*#/.test(l)) {
          cur += 1;
          continue;
        }
        if (/^\t/.test(l)) {
          return { ok: false, error: { line: curLineNo, message: `第 ${curLineNo} 行缩进使用了非法 Tab 字符` }, lines };
        }
        const ind = l.match(/^( *)/)[1].length;
        if (ind === 0) break;
        if (ind !== childIndent) {
          return {
            ok: false,
            error: {
              line: curLineNo,
              message: `第 ${curLineNo} 行嵌套映射缩进错误（期望 ${childIndent} 个空格，实际 ${ind} 个）`,
            },
            lines,
          };
        }

        const subMatch = l.slice(ind).match(/^([A-Za-z0-9_.-]+)[ \t]*:(.*)$/);
        if (!subMatch) {
          return {
            ok: false,
            error: { line: curLineNo, message: `第 ${curLineNo} 行嵌套映射语法错误，无法解析为 'key: value'` },
            lines,
          };
        }

        const subKey = subMatch[1];
        const subRest = subMatch[2].trim();
        const subBlockHeader = parseBlockScalarHeader(subRest);
        if (subBlockHeader) {
          const subBlock = readBlockScalar(lines, cur + 1, closeIdx, childIndent, subBlockHeader);
          if (subBlock.error) return { ok: false, error: subBlock.error, lines };
          nested[subKey] = subBlock.value;
          cur = subBlock.nextIdx;
        } else {
          const parsedSub = parseInlineScalar(subRest, curLineNo);
          if (parsedSub.error) return { ok: false, error: parsedSub.error, lines };
          nested[subKey] = parsedSub.value;
          cur += 1;
        }
      }
      data[key] = nested;
      idx = cur;
      continue;
    }

    // Case 3: Inline scalar (with optional plain multiline continuation)
    const inlineRes = parseInlineScalar(trimmedRest, lineNo);
    if (inlineRes.error) {
      return { ok: false, error: inlineRes.error, lines };
    }

    let val = inlineRes.value;
    let nextIdx = idx + 1;

    // Support folded plain multiline scalar continuation when value was unquoted
    const isPlainString =
      typeof val === "string" &&
      trimmedRest[0] !== '"' &&
      trimmedRest[0] !== "'" &&
      !trimmedRest.startsWith("[") &&
      !trimmedRest.startsWith("{");

    if (isPlainString) {
      const extraParts = [val];
      while (nextIdx < closeIdx) {
        const contLine = lines[nextIdx];
        if (/^[ \t]*$/.test(contLine)) {
          break;
        }
        if (/^\t/.test(contLine)) {
          return {
            ok: false,
            error: { line: nextIdx + 1, message: `第 ${nextIdx + 1} 行缩进使用了非法 Tab 字符` },
            lines,
          };
        }
        const contIndent = contLine.match(/^( *)/)[1].length;
        if (contIndent === 0) break;
        const contText = stripInlineComment(contLine.trim());
        if (/^[A-Za-z0-9_.-]+[ \t]*:(\s|$)/.test(contText) || /^-(\s|$)/.test(contText)) {
          return {
            ok: false,
            error: { line: nextIdx + 1, message: `第 ${nextIdx + 1} 行存在意外缩进的映射/列表项` },
            lines,
          };
        }
        extraParts.push(contText);
        nextIdx += 1;
      }
      val = extraParts.join(" ");
    }

    data[key] = val;
    idx = nextIdx;
  }

  if (!hasAnyKey) {
    return {
      ok: false,
      error: { line: 1, message: "YAML frontmatter 为空，必须包含键值映射（至少包含 name 与 description）" },
      lines,
    };
  }

  const bodyLines = lines.slice(closeIdx + 1);
  // Drop a single trailing empty string caused by trailing newline at EOF for accurate line count
  const totalLines = lines.length > 0 && lines[lines.length - 1] === "" ? lines.length - 1 : lines.length;
  const trimmedBodyLines =
    bodyLines.length > 0 && bodyLines[bodyLines.length - 1] === "" ? bodyLines.slice(0, -1) : bodyLines;

  return {
    ok: true,
    data,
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
          message: `检测到未替换的脚手架占位符 (${label})`,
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
  const regex = /(?:^|[\s(（])((?:\.{1,2}\\[^\s'"`()<>|，。；：]+|(?:references|scripts|assets)\\[^\s'"`()<>|，。；：]+))/g;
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
    if (/^#{1,6}\s*(?:目录|章节导航|内容导航|导航|table\s+of\s+contents|contents|toc)\b/i.test(line.trim())) {
      return true;
    }
    if (/^\s*(?:\*\*|>\s*\*\*|>\s*)(?:目录|章节导航|table\s+of\s+contents|contents|toc)(?:\*\*|[:：])/i.test(line)) {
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
            message: `相对路径 '${rawTarget}' 使用了 Windows 反斜杠 '\\'，请统一改用正斜杠 '/'`,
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
            message: `相对路径目标不存在: '${rawTarget}'`,
          },
          `broken-relative-link:${lineNo}:${resolvedInfo.posixTarget}`
        );
      }

      // Check one-level-deep constraint for files inside references/
      if (isInReferencesDir && resolvedInfo.insideSkill) {
        const targetRel = resolvedInfo.relFromSkill.replace(/\/+$/, "");
        if (targetRel.startsWith("references/") && targetRel !== currentFileRel) {
          addUnique(
            {
              rule: "nested-reference",
              severity: "Major",
              file: currentFileRel,
              line: lineNo,
              message: `违反一层引用深度：'${currentFileRel}' 引用了另一个参考文件 '${targetRel}'（应由 SKILL.md 直接引用）`,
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
        message: `无法读取目录 ${resolvedDir}: ${err.message}`,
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
        message: `无法遍历目录 ${resolvedDir}: ${err.message}`,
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
        message: `根目录存在反模式冗余文档: ${entryName}（Open Spec 建议仅保留供 Agent 消费的文件）`,
      });
      continue;
    }

    const isDir = entry.isDirectory();
    let detail = isDir ? `非 Open Spec 标准目录: ${entryName}/` : `非 Open Spec 标准文件: ${entryName}`;
    if (isDir && entryName === "agents") {
      const openaiYaml = path.join(resolvedDir, "agents", "openai.yaml");
      if (fs.existsSync(openaiYaml)) {
        detail = `非 Open Spec 标准目录: agents/（检测到 OpenAI Codex 单端扩展 agents/openai.yaml）`;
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
      message: "目标根目录缺少必填文件 SKILL.md（文件名须严格大写）",
    });
  } else {
    let rawSkillMd;
    try {
      rawSkillMd = fs.readFileSync(path.join(resolvedDir, "SKILL.md"), "utf8");
    } catch (err) {
      return {
        ioError: {
          code: "IO_ERROR",
          message: `无法读取 SKILL.md: ${err.message}`,
        },
      };
    }

    const fm = parseFrontmatter(rawSkillMd);
    if (!fm.ok) {
      findings.push({
        rule: "frontmatter-invalid",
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
          message: `SKILL.md 正文共 ${metrics.skillMdBodyLines} 行（>= 500 行上限），建议按渐进式披露拆入 references/`,
        });
      } else if (metrics.skillMdBodyLines >= 301) {
        findings.push({
          rule: "body-lines-minor",
          severity: "Minor",
          file: "SKILL.md",
          line: fm.bodyStartLine,
          message: `SKILL.md 正文共 ${metrics.skillMdBodyLines} 行（301–499 行提醒区间），可评估将低频细节拆入 references/`,
        });
      }

      if (metrics.estimatedBodyTokens >= 5000) {
        findings.push({
          rule: "body-tokens-major",
          severity: "Major",
          file: "SKILL.md",
          line: fm.bodyStartLine,
          message: `SKILL.md 正文粗估 ~${metrics.estimatedBodyTokens} tokens（>= 5,000 tokens 上限），请精简或拆入 references/`,
        });
      }

      const { data, keyLines } = fm;

      // 1. Validate frontmatter keys (Open Spec vs Host Extension vs Unknown)
      for (const key of Object.keys(data)) {
        if (OPEN_SPEC_KEYS.has(key)) continue;
        if (KNOWN_HOST_EXTENSION_KEYS.has(key)) {
          findings.push({
            rule: "frontmatter-host-extension",
            severity: "Info",
            file: "SKILL.md",
            line: keyLines[key] ?? 1,
            message: `检测到单端扩展 frontmatter 字段 '${key}'（非纯 Open Spec 标准键，其他宿主可能忽略或拒绝）`,
          });
        } else {
          findings.push({
            rule: "frontmatter-unknown-key",
            severity: "Major",
            file: "SKILL.md",
            line: keyLines[key] ?? 1,
            message: `未知的 frontmatter 字段 '${key}'（不属于 Open Spec 标准键或已知单端扩展）`,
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
          message: "frontmatter 缺少必填字段 'name' 或其值不是非空字符串",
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
            message: `name '${nameStr}' 不合规：须为 1–64 字符，仅包含小写字母、数字和单个连字符，且不得以 '-' 开头或结尾`,
          });
        }

        if (nfkcName !== nfkcDir) {
          findings.push({
            rule: "name-dir-mismatch",
            severity: "Blocker",
            file: "SKILL.md",
            line: keyLines.name,
            message: `name '${nameStr}' 与父目录名 '${dirBasename}' 不一致`,
          });
        }

        const lowerName = nfkcName.toLowerCase();
        const hitWord = RESERVED_NAME_WORDS.find((w) => lowerName.includes(w));
        if (hitWord) {
          findings.push({
            rule: "name-reserved-word",
            severity: "Major",
            file: "SKILL.md",
            line: keyLines.name,
            message: `name '${nameStr}' 包含保留词 '${hitWord}'`,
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
          message: "frontmatter 缺少必填字段 'description' 或其值不是非空字符串",
        });
      } else {
        const desc = data.description.trim();
        if (desc.length > 1024) {
          findings.push({
            rule: "description-too-long",
            severity: "Blocker",
            file: "SKILL.md",
            line: keyLines.description,
            message: `description 长度为 ${desc.length} 字符，超过 1,024 字符上限`,
          });
        }
        if (desc.includes("<") || desc.includes(">")) {
          findings.push({
            rule: "description-angle-brackets",
            severity: "Major",
            file: "SKILL.md",
            line: keyLines.description,
            message: "description 不得包含尖括号 '<' 或 '>'",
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
                ? "compatibility 必须为字符串"
                : compat.trim().length === 0
                  ? "compatibility 不能为空字符串"
                  : `compatibility 长度为 ${compat.length} 字符，超过 500 字符上限`,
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
            message: `孤儿参考文件：'${refRel}' 未被 SKILL.md 直接引用`,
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
                message: `无法读取参考文件 ${refRel}: ${err.message}`,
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
              message: `长参考文件 '${refRel}' 共 ${refLines.length} 行（> 100 行），前 40 行未检测到目录或章节导航`,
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
            message: `资源文件 '${resRel}' 未被 SKILL.md 直接提及（如为脚本内部辅助模块可忽略）`,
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
  lines.push(`目录: ${report.skillDir}`);
  lines.push(`名称: ${report.name ?? "(未解析)"}`);
  lines.push(
    `指标: SKILL.md 共 ${report.metrics.skillMdTotalLines} 行（正文 ${report.metrics.skillMdBodyLines} 行，粗估 ~${report.metrics.estimatedBodyTokens} tokens）| references: ${report.metrics.referenceFiles}, scripts: ${report.metrics.scriptFiles}, assets: ${report.metrics.assetFiles}`
  );
  lines.push(
    `统计: Blocker=${report.counts.Blocker}, Major=${report.counts.Major}, Minor=${report.counts.Minor}, Info=${report.counts.Info}`
  );

  if (report.findings.length === 0) {
    lines.push("发现: 无告警，完全符合 Open Spec 静态检查。");
  } else {
    lines.push("");
    lines.push("发现列表:");
    for (const f of report.findings) {
      const loc = f.line !== null ? `${f.file}:${f.line}` : f.file;
      lines.push(`  [${f.severity}] (${f.rule}) ${loc} — ${f.message}`);
    }
  }
  return lines.join("\n");
}

function outputCliError(code, message, jsonMode) {
  if (jsonMode) {
    process.stdout.write(`${JSON.stringify({ error: { code, message }, passed: false }, null, 2)}\n`);
  } else {
    process.stderr.write(`错误 [${code}]: ${message}\n`);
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
      outputCliError("UNKNOWN_OPTION", `未知选项: ${arg}`, jsonMode);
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
    outputCliError("INVALID_ARGS", "缺少必填参数 <skill-dir>", jsonMode);
    return 1;
  }

  if (positional.length > 1) {
    outputCliError("INVALID_ARGS", `仅接受 1 个 <skill-dir> 参数，实际收到 ${positional.length} 个`, jsonMode);
    return 1;
  }

  const targetPath = path.resolve(positional[0]);
  let stat;
  try {
    stat = fs.statSync(targetPath);
  } catch (err) {
    if (err && (err.code === "ENOENT" || err.code === "ENOTDIR")) {
      outputCliError("PATH_NOT_FOUND", `目标路径不存在: ${targetPath}`, jsonMode);
    } else {
      outputCliError("IO_ERROR", `无法访问目标路径 ${targetPath}: ${err.message}`, jsonMode);
    }
    return 1;
  }

  if (!stat.isDirectory()) {
    outputCliError("NOT_A_DIRECTORY", `目标路径不是目录: ${targetPath}`, jsonMode);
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

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    const code = runCli(process.argv.slice(2));
    process.exit(code);
  } catch (err) {
    const jsonMode = process.argv.slice(2).includes("--json");
    outputCliError("IO_ERROR", `执行静态检查时发生异常: ${err instanceof Error ? err.message : String(err)}`, jsonMode);
    process.exit(1);
  }
}
