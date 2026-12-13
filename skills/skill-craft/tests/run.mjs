#!/usr/bin/env node
/**
 * Standalone regression test entry point: verifies CLI, parser, and static rules in scripts/check_skill.mjs.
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
const PACKAGE_DIR = path.dirname(__dirname);

function checkEntrypoints(dir = PACKAGE_DIR) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) checkEntrypoints(file);
    else if (entry.name === "SKILL.md") assert.equal(dir, PACKAGE_DIR, file);
  }
  if (dir === PACKAGE_DIR) assert.ok(fs.existsSync(path.join(dir, "SKILL.md")));
}

function prepareFixtures(dest) {
  fs.cpSync(path.join(__dirname, "fixtures"), dest, { recursive: true });
  for (const entry of fs.readdirSync(dest, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(dest, entry.name, "SKILL.md");
    if (fs.existsSync(file + ".fixture")) fs.renameSync(file + ".fixture", file);
  }
}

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
    throw new Error(`--json output is not valid JSON:\nstdout: ${res.stdout}\nstderr: ${res.stderr}\nerr: ${err.message}`);
  }
  return { status: res.status, json, stderr: res.stderr };
}

const cases = [];
function test(name, fn) {
  cases.push({ name, fn });
}

function runTest({ name, fn }) {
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

// --- 1. Valid minimal skill ---
test("1. Valid minimal skill: zero findings, exit code 0, complete JSON fields", () => {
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

  // Human-readable mode also exits 0
  const human = runCli([fixture]);
  assert.equal(human.status, 0);
  assert.match(human.stdout, /PASS/);
});

// --- 2. Multiline YAML frontmatter and CRLF line endings ---
test("2. Multiline YAML frontmatter (>- , |, |-, quotes, nested metadata mapping) parses cleanly", () => {
  const fixture = path.join(FIXTURES_DIR, "valid-multiline-yaml");
  const { status, json } = runCheckJson(fixture);
  assert.equal(status, 0);
  assert.equal(json.passed, true);
  assert.equal(json.name, "valid-multiline-yaml");
  assert.deepEqual(json.counts, { Blocker: 0, Major: 0, Minor: 0, Info: 0 });
});

test("2b. CRLF line endings with block scalars and nested mappings parse accurately", () => {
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
    "  tier: \"1\"",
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
  assert.deepEqual(parsed.data.metadata, { owner: "helio", tier: "1" });

  // Run CLI end-to-end against a real CRLF file in a temporary directory
  const tmpRoot = fs.mkdtempSync(path.join(FIXTURES_DIR, "skill-craft-crlf-"));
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

test("2c. YAML syntax, quoted colons, URLs, comments, block scalars and CRLF locations", () => {
  const dir = path.join(FIXTURES_DIR, "demo");
  fs.mkdirSync(dir);
  const check = (value, newline = "\n") => {
    const lines = ["---", "name: demo", "description: " + value, "---", "Summarize each report."];
    fs.writeFileSync(path.join(dir, "SKILL.md"), lines.join(newline));
    return runCheckJson(dir);
  };
  for (const newline of ["\n", "\r\n"]) {
    const bad = check("Use when: writing reports", newline);
    assert.equal(bad.status, 1);
    assert.ok(bad.json.findings.some(f => f.rule === "frontmatter-invalid" && f.severity === "Blocker" && f.line === 3));
    assert.match(runCli([dir]).stdout, /frontmatter-invalid/);
    for (const value of ['"Use when: writing reports"', "Visit https://example.org:8080/path", "Reports # when: now", "|-" + newline + "  Use when: writing reports"]) {
      const good = check(value, newline);
      assert.equal(good.status, 0);
      assert.deepEqual(good.json.findings, []);
    }
  }
  const unknown = check("!custom reports");
  assert.equal(unknown.status, 1);
  assert.ok(unknown.json.findings.some(f => f.rule === "frontmatter-incomplete" && f.line === 3));
});

test("2e. Disallowed raw YAML control characters report frontmatter-invalid at exact line; escapes, tabs, and emoji pass", () => {
  const dir = path.join(FIXTURES_DIR, "yaml-chars");
  fs.mkdirSync(dir, { recursive: true });
  const check = (fmLines) => {
    const content = ["---", "name: yaml-chars", ...fmLines, "---", "Run check.", ""].join("\n");
    fs.writeFileSync(path.join(dir, "SKILL.md"), content, "utf8");
    return runCheckJson(dir);
  };

  for (const [desc, expectedLine] of [
    [["description: bad\u0000text"], 3],
    [["description: bad\u0001text"], 3],
    [["description: ok", "compatibility: bad\u007ftext"], 4],
    [["description: ok", "compatibility: bad\u0080text"], 4],
  ]) {
    const { status, json } = check(desc);
    assert.equal(status, 1);
    assert.equal(json.passed, false);
    const f = json.findings.find((item) => item.rule === "frontmatter-invalid");
    assert.ok(f, `Expected frontmatter-invalid for ${JSON.stringify(desc)}`);
    assert.equal(f.severity, "Blocker");
    assert.equal(f.source, "Open Spec");
    assert.equal(f.line, expectedLine);
  }

  for (const fmLines of [
    ['description: "Escaped \\u0000 and \\x01 are valid YAML."'],
    ["description: Tab\tin scalar and emoji \u{1F680} are valid."],
  ]) {
    const { status, json } = check(fmLines);
    assert.equal(status, 0);
    assert.equal(json.passed, true);
    assert.deepEqual(json.findings, []);
  }
});

test("2f. Unresolved YAML aliases report frontmatter-invalid at alias line; alias bombs remain frontmatter-incomplete", () => {
  const dir = path.join(FIXTURES_DIR, "yaml-aliases");
  fs.mkdirSync(dir, { recursive: true });
  const check = (fmLines) => {
    const content = ["---", "name: yaml-aliases", ...fmLines, "---", "Run check.", ""].join("\n");
    fs.writeFileSync(path.join(dir, "SKILL.md"), content, "utf8");
    return runCheckJson(dir);
  };

  for (const [fmLines, expectedLine] of [
    [["description: Write reports.", "metadata: *missing"], 4],
    [["description: Write reports.", "metadata:", "  nested: *missing"], 5],
    [["description: *later", "metadata: &later hi"], 3],
  ]) {
    const { status, json } = check(fmLines);
    assert.equal(status, 1);
    assert.equal(json.passed, false);
    const f = json.findings.find((item) => item.rule === "frontmatter-invalid");
    assert.ok(f, `Expected frontmatter-invalid for ${JSON.stringify(fmLines)}`);
    assert.equal(f.severity, "Blocker");
    assert.equal(f.source, "Open Spec");
    assert.equal(f.line, expectedLine);
  }

  // Valid defined alias passes
  const validAlias = check(['description: &d "Write reports."', "compatibility: *d"]);
  assert.equal(validAlias.status, 0);
  assert.equal(validAlias.json.passed, true);
  assert.deepEqual(validAlias.json.findings, []);

  // Resource exhaustion alias bomb stays frontmatter-incomplete
  const bomb = check([
    "description: Write reports.",
    "a: &a [1, 1, 1, 1, 1]",
    "b: &b [*a, *a, *a, *a, *a]",
    "c: &c [*b, *b, *b, *b, *b]",
    "d: &d [*c, *c, *c, *c, *c]",
  ]);
  assert.equal(bomb.status, 1);
  assert.equal(bomb.json.passed, false);
  const bombFinding = bomb.json.findings.find((item) => item.rule === "frontmatter-incomplete");
  assert.ok(bombFinding);
  assert.equal(bombFinding.severity, "Blocker");
  assert.equal(bombFinding.source, "Validation incomplete");
});

test("2d. Preserve typed mapping keys and field lines", () => {
  for (const mapping of [' {1: numeric, "1": quoted}', '\n  1: numeric\n  "1": quoted']) {
    const parsed = parseFrontmatter(`---\n# comment\nmetadata:${mapping}\n---`);
    assert.ok(parsed.ok);
    assert.equal(parsed.keyLines.metadata, 3);
    assert.deepEqual(parsed.typedData.get("metadata"), new Map([[1, "numeric"], ["1", "quoted"]]));
  }
});

// --- 3. Frontmatter violations ---
test("3a. Missing SKILL.md reports Blocker and exits 1", () => {
  const fixture = path.join(FIXTURES_DIR, "missing-skill-md");
  const { status, json } = runCheckJson(fixture);
  assert.equal(status, 1);
  assert.equal(json.passed, false);
  assert.equal(hasFinding(json, "skill-md-missing", "Blocker", "SKILL.md"), true);
});

test("3b. Unclosed frontmatter and syntax errors return exact line numbers and Blocker", () => {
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

test("3c. Invalid name, directory mismatch, and missing description all report Blocker", () => {
  const { status, json } = runCheckJson(path.join(FIXTURES_DIR, "bad-name-and-mismatch"));
  assert.equal(status, 1);
  assert.equal(json.passed, false);
  assert.equal(hasFinding(json, "name-invalid", "Blocker", "SKILL.md"), true);
  assert.equal(hasFinding(json, "name-dir-mismatch", "Blocker", "SKILL.md"), true);
  assert.equal(hasFinding(json, "description-missing", "Blocker", "SKILL.md"), true);
});

test("3d. Oversized description (>1024 chars) reports Blocker and exits 1", () => {
  const { status, json } = runCheckJson(path.join(FIXTURES_DIR, "desc-too-long"));
  assert.equal(status, 1);
  assert.equal(json.passed, false);
  assert.equal(hasFinding(json, "description-too-long", "Blocker", "SKILL.md"), true);
});

test("3e. Oversized compatibility, unknown keys, placeholders (Major) and host extensions (Info) classify cleanly with exit code 0", () => {
  const { status, json } = runCheckJson(path.join(FIXTURES_DIR, "claude-reserved-and-desc"));
  assert.equal(status, 0);
  assert.equal(json.passed, true);
  assert.equal(json.counts.Blocker, 0);
  assert.equal(hasFinding(json, "name-reserved-word"), false);
  assert.equal(hasFinding(json, "description-angle-brackets"), false);
  assert.equal(hasFinding(json, "compatibility-invalid", "Major", "SKILL.md"), true);
  assert.equal(hasFinding(json, "frontmatter-unknown-key", "Major", "SKILL.md"), true);
  assert.equal(hasFinding(json, "placeholder-remnant", "Major", "SKILL.md"), true);
  // Both known Claude Code host-extension keys should be classified as Info
  const hostExtFindings = json.findings.filter((f) => f.rule === "frontmatter-host-extension");
  assert.equal(hostExtFindings.length, 2);
  assert.deepEqual(hostExtFindings.map(f => [f.source, f.line]), [["Compatibility", 5], ["Compatibility", 6]]);
  assert.equal(json.findings.find(f => f.rule === "compatibility-invalid").source, "Open Spec");
  assert.ok(hostExtFindings.every((f) => f.severity === "Info"));
  // Inline code `[TODO: example]` must not be flagged as a second placeholder finding
  const placeholderFindings = json.findings.filter((f) => f.rule === "placeholder-remnant");
  assert.equal(placeholderFindings.length, 1);
});

test("3f. Host-specific restrictions are absent from generic checks", () => {
  for (const [name, description] of [
    ["claude-notes", "Write reports"],
    ["notes", "Write reports < 500 words"],
    ["claude-notes", "Write reports < 500 words"],
  ]) {
    const dir = path.join(FIXTURES_DIR, name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "SKILL.md"), `---\nname: ${name}\ndescription: ${description}\n---\nWrite notes.\n`);
    const { status, json } = runCheckJson(dir);
    assert.equal(status, 0);
    assert.deepEqual(json.findings, []);
  }
});

test("3g. metadata and allowed-tools type validation (containers, keys, values, flow/block, dual error & valid control)", () => {
  const dir = path.join(FIXTURES_DIR, "field-types-check");
  fs.mkdirSync(dir, { recursive: true });
  const check = (extraLines) => {
    const content = ["---", "name: field-types-check", "description: Validate optional Open Spec field types.", ...extraLines, "---", "Run field checks.", ""].join("\n");
    fs.writeFileSync(path.join(dir, "SKILL.md"), content, "utf8");
    return runCheckJson(dir);
  };

  // Invalid metadata containers (standalone)
  for (const line of ["metadata: wrong", "metadata: [a, b]", "metadata: null"]) {
    const { status, json } = check([line]);
    assert.equal(status, 0);
    assert.equal(json.passed, true);
    assert.equal(json.counts.Major, 1);
    const f = json.findings.find((item) => item.rule === "metadata-invalid");
    assert.ok(f, `Expected metadata-invalid for '${line}'`);
    assert.equal(f.severity, "Major");
    assert.equal(f.source, "Open Spec");
    assert.equal(f.line, 4);
  }

  // Invalid metadata keys & values (flow and block mappings)
  const badMetaCases = [
    ['metadata: {1: "a"}'],
    ["metadata:", '  1: "a"'],
    ["metadata: {version: 1}"],
    ["metadata:", "  version: 1"],
    ["metadata: {flag: true}"],
    ["metadata:", "  tags:", "    - a"],
    ["metadata:", "  nested:", '    a: "b"'],
  ];
  for (const lines of badMetaCases) {
    const { status, json } = check(lines);
    assert.equal(status, 0);
    assert.equal(json.counts.Major, 1);
    const f = json.findings.find((item) => item.rule === "metadata-invalid");
    assert.ok(f, `Expected metadata-invalid for ${JSON.stringify(lines)}`);
    assert.equal(f.severity, "Major");
    assert.equal(f.source, "Open Spec");
    assert.equal(f.line, 4);
  }

  // Standalone allowed-tools invalid cases (flow array, block array, empty string, comma/semicolon/multiline/tab delimited)
  for (const lines of [
    ["allowed-tools: [Read, Write]"],
    ["allowed-tools:", "  - Read", "  - Write"],
    ['allowed-tools: ""'],
    ["allowed-tools: Read,Write"],
    ["allowed-tools: Read, Write"],
    ["allowed-tools: Bash(git:*), Read"],
    ["allowed-tools: Read; Write"],
    ["allowed-tools: |-", "  Read", "  Write"],
    ['allowed-tools: "Read\\tWrite"'],
  ]) {
    const { status, json } = check(lines);
    assert.equal(status, 0);
    assert.equal(json.passed, true);
    assert.equal(json.counts.Major, 1);
    const f = json.findings.find((item) => item.rule === "allowed-tools-invalid");
    assert.ok(f, `Expected allowed-tools-invalid for ${JSON.stringify(lines)}`);
    assert.equal(f.severity, "Major");
    assert.equal(f.source, "Open Spec");
    assert.equal(f.line, 4);
  }

  // Spec Section 3 dual-error example: both Major findings reported with exact lines, exit 0
  const dual = check(["metadata: wrong", "allowed-tools: [Read, Write]"]);
  assert.equal(dual.status, 0);
  assert.equal(dual.json.passed, true);
  assert.equal(dual.json.counts.Blocker, 0);
  assert.equal(dual.json.counts.Major, 2);
  const metaErr = dual.json.findings.find((f) => f.rule === "metadata-invalid");
  const toolsErr = dual.json.findings.find((f) => f.rule === "allowed-tools-invalid");
  assert.ok(metaErr && toolsErr);
  assert.equal(metaErr.severity, "Major");
  assert.equal(metaErr.source, "Open Spec");
  assert.equal(metaErr.line, 4);
  assert.equal(toolsErr.severity, "Major");
  assert.equal(toolsErr.source, "Open Spec");
  assert.equal(toolsErr.line, 5);
  const dualHuman = runCli([dir]);
  assert.equal(dualHuman.status, 0);
  assert.match(dualHuman.stdout, /metadata-invalid.*Open Spec.*SKILL\.md:4/);
  assert.match(dualHuman.stdout, /allowed-tools-invalid.*Open Spec.*SKILL\.md:5/);

  // Spec Section 3 positive control + quoted numeric strings (flow & block) + valid allowed-tools patterns
  for (const lines of [
    ['metadata: {version: "1"}', "allowed-tools: Read Write"],
    ["metadata:", '  "1": "2"', '  version: "1.0"', "allowed-tools: Bash(git:*) Read"],
    ["allowed-tools: Bash(git log --format=%H,%s) Read"],
    ["allowed-tools: >-", "  Read", "  Write"],
  ]) {
    const { status, json } = check(lines);
    assert.equal(status, 0);
    assert.equal(json.passed, true);
    assert.deepEqual(json.findings, []);
  }
});

// --- 4. Links, paths, and fenced code isolation ---
test("4. Link and path integrity: broken links report Blocker, backslashes report Major, fenced blocks and external/anchor/env paths do not false-positive", () => {
  const fixture = path.join(FIXTURES_DIR, "links-and-fences");
  const { status, json } = runCheckJson(fixture);
  assert.equal(status, 1);
  assert.equal(json.passed, false);

  const brokenFindings = json.findings.filter((f) => f.rule === "broken-relative-link");
  assert.equal(brokenFindings.length, 2, `Expected exactly 2 broken links, got: ${JSON.stringify(brokenFindings)}`);
  assert.ok(brokenFindings.every((f) => f.severity === "Blocker"));
  assert.ok(brokenFindings.some((f) => f.message.includes("references/missing.md")));
  assert.ok(brokenFindings.some((f) => f.message.includes("scripts/missing.mjs")));

  const backslashFindings = json.findings.filter((f) => f.rule === "windows-backslash-path");
  assert.equal(backslashFindings.length, 2, `Expected exactly 2 backslash warnings, got: ${JSON.stringify(backslashFindings)}`);
  assert.ok(backslashFindings.every((f) => f.severity === "Major"));

  // Ensure paths inside fenced code blocks and env vars do not trigger false positives
  assert.equal(
    json.findings.some((f) => f.message.includes("not-real") || f.message.includes("tilde") || f.message.includes("USERPROFILE")),
    false
  );
  assert.equal(json.metrics.referenceFiles, 1);
  assert.equal(json.metrics.scriptFiles, 1);
  assert.equal(json.metrics.assetFiles, 0);
});

// --- 5. Progressive disclosure checks ---
test("5a. Progressive disclosure: nested references, orphan references, unreferenced scripts/assets, and long references without TOC classify accurately", () => {
  const fixture = path.join(FIXTURES_DIR, "disclosure-violations");
  const { status, json } = runCheckJson(fixture);
  assert.equal(status, 0);
  assert.equal(json.passed, true);
  assert.equal(json.counts.Blocker, 0);

  const nested = json.findings.find(f => f.rule === "nested-reference");
  assert.equal(nested.source, "Engineering guidance");
  assert.equal(nested.line, 3);
  const toc = json.findings.find(f => f.rule === "long-reference-no-toc");
  assert.equal(toc.source, "Engineering guidance");
  assert.equal(toc.line, 1);
  assert.match(runCli([fixture]).stdout, /Engineering guidance.*references\/a.md:3/);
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

test("5b. Body line and estimated token budget thresholds: 300 clean, 301 Minor, 500 Major, >=5000 tokens Major", () => {
  const tmpRoot = fs.mkdtempSync(path.join(FIXTURES_DIR, "skill-craft-budget-"));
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

    // 50 lines of CJK prose, ~110 chars per line -> estimated >= 5,500 tokens while staying at 50 lines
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

// --- 6. Root non-standard entry tiers ---
test("6. Root non-standard entry tiers: README.md / CHANGELOG.md report Major; tests/ and agents/openai.yaml report Info; exit code 0", () => {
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

// --- 7. CLI and error handling ---
test("7a. --help prints usage and exits 0", () => {
  const res = runCli(["--help"]);
  assert.equal(res.status, 0);
  assert.match(res.stdout, /check_skill\.mjs/);
  assert.match(res.stdout, /--json/);
});

test("7b. Missing args, unknown options, missing paths, and non-directory paths exit 1 without raw stack traces", () => {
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

checkEntrypoints();
const tempDir = fs.realpathSync(os.tmpdir());
const relative = path.relative(fs.realpathSync(PACKAGE_DIR), tempDir);
assert.ok(path.isAbsolute(relative) || relative === ".." || relative.startsWith(".." + path.sep),
  "Choose a system temporary directory outside the skill package");
const FIXTURES_DIR = fs.mkdtempSync(path.join(tempDir, "skill-craft-fixtures-"));
try {
  prepareFixtures(FIXTURES_DIR);
  checkEntrypoints();
  cases.forEach(runTest);
} finally {
  fs.rmSync(FIXTURES_DIR, { recursive: true, force: true });
  checkEntrypoints();
}

process.stdout.write(`\nSummary: ${passedCount} passed, ${failedCount} failed\n`);
process.exitCode = failedCount > 0 ? 1 : 0;
