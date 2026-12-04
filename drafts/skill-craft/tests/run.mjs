#!/usr/bin/env node
/**
 * 零依赖回归测试入口：验证 scripts/check_skill.mjs 的 CLI、解析器与静态规则。
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { parseFrontmatter } from "../scripts/check_skill.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT_PATH = path.resolve(__dirname, "../scripts/check_skill.mjs");
const FIXTURES_DIR = path.resolve(__dirname, "fixtures");

let passedCount = 0;
let failedCount = 0;

function runCli(args) {
  const res = spawnSync(process.execPath, [SCRIPT_PATH, ...args], {
    encoding: "utf8",
  });
  return {
    status: res.status,
    stdout: res.stdout ?? "",
    stderr: res.stderr ?? "",
  };
}

function runCheckJson(dirPath) {
  const res = runCli([dirPath, "--json"]);
  let json;
  try {
    json = JSON.parse(res.stdout);
  } catch (err) {
    throw new Error(`--json 输出不是合法 JSON:\nstdout: ${res.stdout}\nstderr: ${res.stderr}\nerr: ${err.message}`);
  }
  return { status: res.status, json, stderr: res.stderr };
}

function test(name, fn) {
  try {
    fn();
    passedCount += 1;
    process.stdout.write(`PASS  ${name}\n`);
  } catch (err) {
    failedCount += 1;
    process.stderr.write(`FAIL  ${name}\n  ${err instanceof Error ? err.stack : String(err)}\n`);
  }
}

function hasFinding(report, rule, severity, file) {
  return report.findings.some(
    (f) =>
      f.rule === rule &&
      (severity === undefined || f.severity === severity) &&
      (file === undefined || f.file === file)
  );
}

// --- 1. 合法极简 skill ---
test("1. 合法极简 skill：零告警、退出码 0、JSON 字段完整", () => {
  const fixture = path.join(FIXTURES_DIR, "valid-minimal");
  const { status, json } = runCheckJson(fixture);
  assert.equal(status, 0);
  assert.equal(json.passed, true);
  assert.equal(json.name, "valid-minimal");
  assert.deepEqual(json.counts, { Blocker: 0, Major: 0, Minor: 0, Info: 0 });
  assert.deepEqual(json.findings, []);
  assert.equal(typeof json.metrics.skillMdTotalLines, "number");
  assert.equal(typeof json.metrics.skillMdBodyLines, "number");
  assert.equal(typeof json.metrics.estimatedBodyTokens, "number");
  assert.equal(json.metrics.referenceFiles, 0);
  assert.equal(json.metrics.scriptFiles, 0);
  assert.equal(json.metrics.assetFiles, 0);

  // 人类可读模式也返回 0
  const human = runCli([fixture]);
  assert.equal(human.status, 0);
  assert.match(human.stdout, /PASS/);
});

// --- 2. 多行 YAML frontmatter 与 CRLF 换行 ---
test("2. 多行 YAML frontmatter（>-、|、|-、引号、metadata 嵌套映射）正确解析", () => {
  const fixture = path.join(FIXTURES_DIR, "valid-multiline-yaml");
  const { status, json } = runCheckJson(fixture);
  assert.equal(status, 0);
  assert.equal(json.passed, true);
  assert.equal(json.name, "valid-multiline-yaml");
  assert.deepEqual(json.counts, { Blocker: 0, Major: 0, Minor: 0, Info: 0 });
});

test("2b. CRLF 换行与多行块/嵌套映射解析精确校验", () => {
  const crlfContent = [
    "---",
    "name: 'crlf-skill'",
    "description: >-",
    "  First folded line",
    "  second folded line.",
    "compatibility: |-",
    "  Line A",
    "  Line B",
    "metadata:",
    "  owner: \"helio\"",
    "  tier: 1",
    "---",
    "",
    "# CRLF Body",
    "",
    "Hello world.",
    "",
  ].join("\r\n");

  const parsed = parseFrontmatter(crlfContent);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.data.name, "crlf-skill");
  assert.equal(parsed.data.description, "First folded line second folded line.");
  assert.equal(parsed.data.compatibility, "Line A\nLine B");
  assert.deepEqual(parsed.data.metadata, { owner: "helio", tier: 1 });

  // 通过临时目录端到端运行 CLI 验证真实 CRLF 文件
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "skill-craft-crlf-"));
  const skillDir = path.join(tmpRoot, "crlf-skill");
  fs.mkdirSync(skillDir);
  fs.writeFileSync(path.join(skillDir, "SKILL.md"), crlfContent, "utf8");
  try {
    const { status, json } = runCheckJson(skillDir);
    assert.equal(status, 0);
    assert.equal(json.passed, true);
    assert.equal(json.name, "crlf-skill");
    assert.deepEqual(json.counts, { Blocker: 0, Major: 0, Minor: 0, Info: 0 });
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

// --- 3. Frontmatter 违规 ---
test("3a. 缺少 SKILL.md 报 Blocker 且退出码 1", () => {
  const fixture = path.join(FIXTURES_DIR, "missing-skill-md");
  const { status, json } = runCheckJson(fixture);
  assert.equal(status, 1);
  assert.equal(json.passed, false);
  assert.equal(hasFinding(json, "skill-md-missing", "Blocker", "SKILL.md"), true);
});

test("3b. 未闭合 frontmatter 与语法错误返回明确行号与 Blocker", () => {
  const unclosed = runCheckJson(path.join(FIXTURES_DIR, "invalid-yaml-unclosed"));
  assert.equal(unclosed.status, 1);
  assert.equal(unclosed.json.passed, false);
  const unclosedFinding = unclosed.json.findings.find((f) => f.rule === "frontmatter-invalid");
  assert.ok(unclosedFinding);
  assert.equal(unclosedFinding.severity, "Blocker");
  assert.equal(unclosedFinding.line, 1);

  const badSyntax = runCheckJson(path.join(FIXTURES_DIR, "invalid-yaml-syntax"));
  assert.equal(badSyntax.status, 1);
  assert.equal(badSyntax.json.passed, false);
  const syntaxFinding = badSyntax.json.findings.find((f) => f.rule === "frontmatter-invalid");
  assert.ok(syntaxFinding);
  assert.equal(syntaxFinding.severity, "Blocker");
  assert.equal(syntaxFinding.line, 3);
});

test("3c. name 不合规、与目录不一致及 description 缺失均报 Blocker", () => {
  const { status, json } = runCheckJson(path.join(FIXTURES_DIR, "bad-name-and-mismatch"));
  assert.equal(status, 1);
  assert.equal(json.passed, false);
  assert.equal(hasFinding(json, "name-invalid", "Blocker", "SKILL.md"), true);
  assert.equal(hasFinding(json, "name-dir-mismatch", "Blocker", "SKILL.md"), true);
  assert.equal(hasFinding(json, "description-missing", "Blocker", "SKILL.md"), true);
});

test("3d. description 超长（>1024 字符）报 Blocker 且退出码 1", () => {
  const { status, json } = runCheckJson(path.join(FIXTURES_DIR, "desc-too-long"));
  assert.equal(status, 1);
  assert.equal(json.passed, false);
  assert.equal(hasFinding(json, "description-too-long", "Blocker", "SKILL.md"), true);
});

test("3e. 保留词、尖括号、超长 compatibility、未知键、占位符（Major）与单端扩展键（Info）准确分级且无 Blocker 时退出码 0", () => {
  const { status, json } = runCheckJson(path.join(FIXTURES_DIR, "claude-reserved-and-desc"));
  assert.equal(status, 0);
  assert.equal(json.passed, true);
  assert.equal(json.counts.Blocker, 0);
  assert.equal(hasFinding(json, "name-reserved-word", "Major", "SKILL.md"), true);
  assert.equal(hasFinding(json, "description-angle-brackets", "Major", "SKILL.md"), true);
  assert.equal(hasFinding(json, "compatibility-invalid", "Major", "SKILL.md"), true);
  assert.equal(hasFinding(json, "frontmatter-unknown-key", "Major", "SKILL.md"), true);
  assert.equal(hasFinding(json, "placeholder-remnant", "Major", "SKILL.md"), true);
  // 两个已知 Claude Code 单端扩展键应为 Info
  const hostExtFindings = json.findings.filter((f) => f.rule === "frontmatter-host-extension");
  assert.equal(hostExtFindings.length, 2);
  assert.ok(hostExtFindings.every((f) => f.severity === "Info"));
  // 行内代码中的 `[TODO: example]` 不应被误报为第二条占位符
  const placeholderFindings = json.findings.filter((f) => f.rule === "placeholder-remnant");
  assert.equal(placeholderFindings.length, 1);
});

// --- 4. 链接、路径与代码块隔离 ---
test("4. 链接与路径完整性：断链报 Blocker、反斜杠报 Major，围栏代码块与外链/锚点/环境变量路径不误报", () => {
  const fixture = path.join(FIXTURES_DIR, "links-and-fences");
  const { status, json } = runCheckJson(fixture);
  assert.equal(status, 1);
  assert.equal(json.passed, false);

  const brokenFindings = json.findings.filter((f) => f.rule === "broken-relative-link");
  assert.equal(brokenFindings.length, 2, `期望恰好 2 条断链，实际: ${JSON.stringify(brokenFindings)}`);
  assert.ok(brokenFindings.every((f) => f.severity === "Blocker"));
  assert.ok(brokenFindings.some((f) => f.message.includes("references/missing.md")));
  assert.ok(brokenFindings.some((f) => f.message.includes("scripts/missing.mjs")));

  const backslashFindings = json.findings.filter((f) => f.rule === "windows-backslash-path");
  assert.equal(backslashFindings.length, 2, `期望恰好 2 条反斜杠告警，实际: ${JSON.stringify(backslashFindings)}`);
  assert.ok(backslashFindings.every((f) => f.severity === "Major"));

  // 确保代码块内与环境变量路径均未误报
  assert.equal(
    json.findings.some((f) => f.message.includes("not-real") || f.message.includes("tilde") || f.message.includes("USERPROFILE")),
    false
  );
  assert.equal(json.metrics.referenceFiles, 1);
  assert.equal(json.metrics.scriptFiles, 1);
  assert.equal(json.metrics.assetFiles, 0);
});

// --- 5. 渐进式披露检查 ---
test("5a. 渐进式披露：二层嵌套引用、孤儿 references、未提及脚本/资产、长参考文件缺 TOC 准确分级", () => {
  const fixture = path.join(FIXTURES_DIR, "disclosure-violations");
  const { status, json } = runCheckJson(fixture);
  assert.equal(status, 0);
  assert.equal(json.passed, true);
  assert.equal(json.counts.Blocker, 0);

  assert.equal(json.metrics.referenceFiles, 5);
  assert.equal(json.metrics.scriptFiles, 2);
  assert.equal(json.metrics.assetFiles, 2);

  assert.equal(hasFinding(json, "nested-reference", "Major", "references/a.md"), true);
  assert.equal(hasFinding(json, "orphan-reference", "Major", "references/orphan.md"), true);
  assert.equal(hasFinding(json, "orphan-reference", "Major", "references/a.md"), false);
  assert.equal(hasFinding(json, "orphan-reference", "Major", "references/b.md"), false);

  assert.equal(hasFinding(json, "unreferenced-resource", "Info", "scripts/helper.mjs"), true);
  assert.equal(hasFinding(json, "unreferenced-resource", "Info", "assets/unused.txt"), true);
  assert.equal(hasFinding(json, "unreferenced-resource", "Info", "scripts/main.mjs"), false);
  assert.equal(hasFinding(json, "unreferenced-resource", "Info", "assets/used.txt"), false);

  assert.equal(hasFinding(json, "long-reference-no-toc", "Minor", "references/long-no-toc.md"), true);
  assert.equal(hasFinding(json, "long-reference-no-toc", "Minor", "references/long-with-toc.md"), false);
});

test("5b. 正文行数与估算 token 预算阈值：300 无告警、301 报 Minor、500 报 Major、>=5000 tokens 报 Major", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "skill-craft-budget-"));
  const makeTempSkill = (name, bodyLines) => {
    const dir = path.join(tmpRoot, name);
    fs.mkdirSync(dir);
    const content = `---\nname: ${name}\ndescription: Budget threshold test skill.\n---\n${bodyLines.join("\n")}\n`;
    fs.writeFileSync(path.join(dir, "SKILL.md"), content, "utf8");
    return dir;
  };

  try {
    const dir300 = makeTempSkill("budget-300", Array.from({ length: 300 }, (_, i) => `Line ${i + 1}`));
    const res300 = runCheckJson(dir300);
    assert.equal(res300.status, 0);
    assert.equal(res300.json.metrics.skillMdBodyLines, 300);
    assert.equal(res300.json.counts.Minor, 0);
    assert.equal(res300.json.counts.Major, 0);

    const dir301 = makeTempSkill("budget-301", Array.from({ length: 301 }, (_, i) => `Line ${i + 1}`));
    const res301 = runCheckJson(dir301);
    assert.equal(res301.status, 0);
    assert.equal(res301.json.metrics.skillMdBodyLines, 301);
    assert.equal(hasFinding(res301.json, "body-lines-minor", "Minor", "SKILL.md"), true);
    assert.equal(hasFinding(res301.json, "body-lines-major", "Major", "SKILL.md"), false);

    const dir500 = makeTempSkill("budget-500", Array.from({ length: 500 }, (_, i) => `Line ${i + 1}`));
    const res500 = runCheckJson(dir500);
    assert.equal(res500.status, 0);
    assert.equal(res500.json.metrics.skillMdBodyLines, 500);
    assert.equal(hasFinding(res500.json, "body-lines-major", "Major", "SKILL.md"), true);

    // 50 行中文长段，每行 110 个汉字 -> 粗估 >= 5,500 tokens，但行数仅 50 行
    const cjkLine = "这是一段用于测试正文粗估词元预算上限的中文文本示例内容用于验证阈值触发逻辑是否准确无误并且涵盖边界情况说明补充测试样本数据。".repeat(2);
    const dirTokens = makeTempSkill("budget-tokens", Array.from({ length: 50 }, () => cjkLine));
    const resTokens = runCheckJson(dirTokens);
    assert.equal(resTokens.status, 0);
    assert.ok(resTokens.json.metrics.estimatedBodyTokens >= 5000);
    assert.equal(hasFinding(resTokens.json, "body-tokens-major", "Major", "SKILL.md"), true);
    assert.equal(hasFinding(resTokens.json, "body-lines-major", "Major", "SKILL.md"), false);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

// --- 6. 非标准项分层 ---
test("6. 根目录非标准项分层：README.md / CHANGELOG.md 报 Major；tests/ 与 agents/openai.yaml 报 Info；退出码 0", () => {
  const { status, json } = runCheckJson(path.join(FIXTURES_DIR, "root-entries-tiers"));
  assert.equal(status, 0);
  assert.equal(json.passed, true);
  assert.equal(hasFinding(json, "disallowed-aux-file", "Major", "README.md"), true);
  assert.equal(hasFinding(json, "disallowed-aux-file", "Major", "CHANGELOG.md"), true);
  assert.equal(hasFinding(json, "non-standard-entry", "Info", "tests"), true);
  assert.equal(hasFinding(json, "non-standard-entry", "Info", "agents"), true);
  const agentsFinding = json.findings.find((f) => f.file === "agents");
  assert.match(agentsFinding.message, /openai\.yaml/);
});

// --- 7. CLI 与错误处理 ---
test("7a. --help 输出用法并返回 0", () => {
  const res = runCli(["--help"]);
  assert.equal(res.status, 0);
  assert.match(res.stdout, /check_skill\.mjs/);
  assert.match(res.stdout, /--json/);
});

test("7b. 缺少参数、未知选项、不存在路径、非目录路径均返回 1 且无未捕获堆栈", () => {
  const noArgs = runCli([]);
  assert.equal(noArgs.status, 1);
  assert.doesNotMatch(noArgs.stderr, /\bat\s+.*check_skill\.mjs/);

  const noArgsJson = runCli(["--json"]);
  assert.equal(noArgsJson.status, 1);
  const parsedNoArgs = JSON.parse(noArgsJson.stdout);
  assert.equal(parsedNoArgs.passed, false);
  assert.equal(parsedNoArgs.error.code, "INVALID_ARGS");

  const unknownOpt = runCli(["--bogus", "--json"]);
  assert.equal(unknownOpt.status, 1);
  const parsedUnknown = JSON.parse(unknownOpt.stdout);
  assert.equal(parsedUnknown.error.code, "UNKNOWN_OPTION");

  const notFound = runCli([path.join(FIXTURES_DIR, "does-not-exist-xyz"), "--json"]);
  assert.equal(notFound.status, 1);
  const parsedNotFound = JSON.parse(notFound.stdout);
  assert.equal(parsedNotFound.error.code, "PATH_NOT_FOUND");

  const notDir = runCli([path.join(FIXTURES_DIR, "valid-minimal", "SKILL.md"), "--json"]);
  assert.equal(notDir.status, 1);
  const parsedNotDir = JSON.parse(notDir.stdout);
  assert.equal(parsedNotDir.error.code, "NOT_A_DIRECTORY");
});

process.stdout.write(`\nSummary: ${passedCount} passed, ${failedCount} failed\n`);
process.exit(failedCount > 0 ? 1 : 0);
