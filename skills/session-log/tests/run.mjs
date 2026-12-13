#!/usr/bin/env node
// Fixture tests for the session-log claude-code backend and export dispatcher.
// Zero dependencies, Node >= 18. Run: node skills/session-log/tests/run.mjs
//
// Goldens are generated from the current implementation with TZ=UTC and a
// relative fixture path, then were inspected by hand. Keep this runner hermetic:
// every child gets TZ=UTC and no ambient CLAUDE_CODE_SESSION_ID /
// CLAUDE_CONFIG_DIR unless a test sets them explicitly.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BACKEND = path.join(HERE, '..', 'scripts', 'claude-code.mjs');
const ANTIGRAVITY = path.join(HERE, '..', 'scripts', 'antigravity.mjs');
const CODEX = path.join(HERE, '..', 'scripts', 'codex.mjs');
const EXPORT = path.join(HERE, '..', 'scripts', 'export.mjs');
const FIXTURE = 'fixtures/minimal.jsonl';
const AG_FIXTURE = 'fixtures/antigravity-full.jsonl';
const CODEX_FIXTURE = 'fixtures/codex-rollout.jsonl';
const CODEX_FORK_FIXTURE = 'fixtures/codex-fork.jsonl';
const GOLDEN = path.join(HERE, 'golden');
const SESSION_ID = '11111111-1111-4111-8111-111111111111';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`ok   ${name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${name}`);
    for (const line of String(e?.stack || e).split(/\r?\n/)) console.log(`     ${line}`);
  }
}

function run(args, { cwd = HERE, env = {}, input } = {}) {
  const base = { ...process.env, TZ: 'UTC' };
  delete base.CLAUDE_CODE_SESSION_ID;
  delete base.CLAUDE_CONFIG_DIR;
  delete base.ANTIGRAVITY_APP_DATA_DIR;
  delete base.ANTIGRAVITY_CONVERSATION_ID;
  delete base.CODEX_THREAD_ID;
  delete base.CODEX_HOME;
  const r = spawnSync(process.execPath, args, {
    cwd,
    encoding: 'utf8',
    input,
    env: { ...base, ...env },
    maxBuffer: 64 * 1024 * 1024,
  });
  if (r.error) throw r.error;
  return r;
}

function runOk(args, opts) {
  const r = run(args, opts);
  assert.equal(r.status, 0, `exit ${r.status}\n${r.stderr}`);
  return r;
}

function golden(name) {
  return fs.readFileSync(path.join(GOLDEN, name), 'utf8').replace(/\r\n/g, '\n');
}

const normalize = (s) => s.replace(/\r\n/g, '\n');

// ---------- golden output ----------

for (const [name, args] of [
  ['summary', ['summary', FIXTURE]],
  ['transcript', ['transcript', FIXTURE]],
  ['user', ['user', FIXTURE]],
  ['tools', ['tools', FIXTURE]],
  ['usage', ['usage', FIXTURE]],
  ['get', ['get', FIXTURE, '1']],
]) {
  test(`golden: ${args.join(' ')}`, () => {
    const r = runOk([BACKEND, ...args]);
    assert.equal(normalize(r.stdout), golden(`${name}.txt`));
  });
}

// ---------- transcript flags ----------

test('transcript --no-meta hides meta bodies but keeps command entries', () => {
  const out = runOk([BACKEND, 'transcript', FIXTURE, '--no-meta']).stdout;
  assert.ok(!out.includes('Base directory for this skill'));
  assert.ok(out.includes('<command-name>/session-log</command-name>'));
  assert.ok(out.includes('(1 meta entries hidden'));
});

test('transcript --no-cmd hides command entries but keeps meta bodies', () => {
  const out = runOk([BACKEND, 'transcript', FIXTURE, '--no-cmd']).stdout;
  assert.ok(!out.includes('<command-name>/session-log</command-name>'));
  assert.ok(out.includes('Base directory for this skill'));
  assert.ok(out.includes('(1 command entries hidden'));
});

test('transcript --no-tools hides tool call and result lines', () => {
  const out = runOk([BACKEND, 'transcript', FIXTURE, '--no-tools']).stdout;
  assert.ok(!out.includes('→ Read'));
  assert.ok(!out.includes('← 33B'));
  assert.ok(out.includes("I'll inspect the README first."));
});

// ---------- JSON output ----------
// summary --json and get emit a single JSON object; transcript, user, tools,
// usage, and grep emit one JSON object per record (NDJSON) with --json.

test('--json emits one JSON object for summary', () => {
  const out = runOk([BACKEND, 'summary', FIXTURE, '--json']).stdout.trim();
  assert.equal(out.split(/\r?\n/).length, 1);
  const obj = JSON.parse(out);
  assert.equal(obj.session.sessionIds[0], SESSION_ID);
  assert.equal(obj.conversation.toolCalls, 2);
  assert.equal(obj.conversation.userPrompts, 3);
  assert.equal(obj.usageByModel['claude-sonnet-5-5'].input, 990);
});

test('--json emits valid NDJSON for user/tools/grep', () => {
  const cases = [
    ['user', 3],
    ['tools', 2],
  ];
  for (const [cmd, count] of cases) {
    const lines = runOk([BACKEND, cmd, FIXTURE, '--json'])
      .stdout.trim()
      .split(/\r?\n/)
      .filter(Boolean);
    assert.equal(lines.length, count, `${cmd}: ${lines.length} lines`);
    for (const line of lines) JSON.parse(line);
  }
  const hits = runOk([BACKEND, 'grep', FIXTURE, 'README', '--json'])
    .stdout.trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  assert.equal(hits.length, 2);
  assert.equal(hits[0].idx, 1);
});

// ---------- grep invariants ----------

test('grep reports one line per matching event and -i is case-insensitive', () => {
  const out = runOk([BACKEND, 'grep', FIXTURE, 'README']).stdout;
  const lines = out.trim().split(/\r?\n/);
  assert.equal(lines.length, 2);
  assert.ok(lines[0].startsWith('#1'));
  assert.ok(lines[0].includes('⟦README⟧'));
  assert.equal(runOk([BACKEND, 'grep', FIXTURE, 'readme', '-i']).stdout, out);
});

// ---------- current-invocation trimming ----------

function withCurrentSession(fn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'session-log-current-'));
  try {
    const project = path.join(tmp, 'project');
    fs.mkdirSync(project, { recursive: true });
    const config = path.join(tmp, 'claude');
    const munge = (p) => p.replace(/[^A-Za-z0-9]/g, '-');
    const dir = path.join(config, 'projects', munge(project));
    fs.mkdirSync(dir, { recursive: true });
    const id = '22222222-2222-4222-8222-222222222222';
    const file = path.join(dir, `${id}.jsonl`);
    fs.copyFileSync(path.join(HERE, FIXTURE), file);
    return fn({
      cwd: project,
      file,
      env: { CLAUDE_CONFIG_DIR: config, CLAUDE_CODE_SESSION_ID: id },
    });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

test('current locator trims the invoking turn; --include-current restores it', () =>
  withCurrentSession(({ cwd, env }) => {
    const trimmed = runOk([BACKEND, 'user', 'current'], { cwd, env });
    assert.ok(!trimmed.stdout.includes('Now run the transcript parser.'));
    assert.ok(trimmed.stdout.includes('Show me how the fixture parser handles tool calls.'));
    assert.match(trimmed.stderr, /current invocation excluded from L10/);

    const full = runOk([BACKEND, 'user', 'current', '--include-current'], { cwd, env });
    assert.ok(full.stdout.includes('Now run the transcript parser.'));
  }));

test('an explicit path matching the current session is trimmed too', () =>
  withCurrentSession(({ cwd, file, env }) => {
    const trimmed = runOk([BACKEND, 'user', file], { cwd, env });
    assert.ok(!trimmed.stdout.includes('Now run the transcript parser.'));

    const full = runOk([BACKEND, 'user', file, '--include-current'], { cwd, env });
    assert.ok(full.stdout.includes('Now run the transcript parser.'));
  }));

test('an explicit path without env-backed resolution fails open (no trim)', () => {
  const out = runOk([BACKEND, 'user', FIXTURE]).stdout;
  assert.ok(out.includes('Now run the transcript parser.'));
});

// ---------- export dispatcher ----------

test('export writes the five views and reruns byte-identically', () => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'session-log-export-'));
  try {
    const args = [EXPORT, 'claude-code', FIXTURE, '--out', outDir];
    runOk(args);
    const expected = [
      `${SESSION_ID}-summary.md`,
      `${SESSION_ID}-tools.md`,
      `${SESSION_ID}-transcript.md`,
      `${SESSION_ID}-usage.md`,
      `${SESSION_ID}-user.md`,
    ];
    assert.deepEqual(fs.readdirSync(outDir).sort(), expected);

    const snapshot = Object.fromEntries(
      expected.map((f) => [f, fs.readFileSync(path.join(outDir, f), 'utf8')])
    );
    runOk(args);
    for (const f of expected)
      assert.equal(fs.readFileSync(path.join(outDir, f), 'utf8'), snapshot[f], f);

    assert.equal(snapshot[`${SESSION_ID}-user.md`], runOk([BACKEND, 'user', FIXTURE]).stdout);
    assert.ok(!snapshot[`${SESSION_ID}-transcript.md`].includes('→ Read'));
    assert.ok(!snapshot[`${SESSION_ID}-transcript.md`].includes('Base directory for this skill'));
    assert.ok(snapshot[`${SESSION_ID}-transcript.md`].includes('<command-name>/session-log</command-name>'));
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

// ---------- errors and repeatability ----------

test('unknown command, missing file, and missing get ref exit nonzero', () => {
  assert.notEqual(run([BACKEND, 'bogus', FIXTURE]).status, 0);
  assert.notEqual(run([BACKEND, 'summary', 'fixtures/does-not-exist.jsonl']).status, 0);
  assert.notEqual(run([BACKEND, 'get', FIXTURE]).status, 0);
});

test('the same command twice is byte-identical', () => {
  const a = runOk([BACKEND, 'transcript', FIXTURE]).stdout;
  const b = runOk([BACKEND, 'transcript', FIXTURE]).stdout;
  assert.equal(a, b);
});

// ---------- antigravity backend ----------

test('antigravity: summary, usage, tools, user, transcript, get, grep', () => {
  const sumJson = JSON.parse(runOk([ANTIGRAVITY, 'summary', AG_FIXTURE, '--json']).stdout.trim());
  assert.equal(sumJson.conversation.userPrompts, 2);
  assert.equal(sumJson.conversation.commandOrMeta, 2);
  assert.equal(sumJson.conversation.assistantMessages, 3);
  assert.equal(sumJson.conversation.toolCalls, 4);
  assert.equal(sumJson.conversation.toolErrors, 2);
  assert.equal(sumJson.usageByModel['gemini-3-pro'].input, 2000);
  assert.equal(sumJson.usageByModel['gemini-3-pro'].cacheRead, 3900);
  assert.equal(sumJson.usageByModel['gemini-3-pro'].output, 150);

  // user view keeps only <USER_REQUEST> real human prompts
  const userOut = runOk([ANTIGRAVITY, 'user', AG_FIXTURE]).stdout;
  assert.ok(userOut.includes('Inspect README and run git status.'));
  assert.ok(userOut.includes('Now summarize this session.'));
  assert.ok(!userOut.includes('ADDITIONAL_METADATA'));
  assert.ok(!userOut.includes('USER_SETTINGS_CHANGE'));

  // transcript shows meta by default, hides with --no-meta, shows thinking with --thinking
  const trAll = runOk([ANTIGRAVITY, 'transcript', AG_FIXTURE]).stdout;
  assert.ok(trAll.includes('[meta]'));
  assert.ok(trAll.includes('ADDITIONAL_METADATA'));
  assert.ok(!trAll.includes('[thinking]'));

  const trNoMeta = runOk([ANTIGRAVITY, 'transcript', AG_FIXTURE, '--no-meta', '--thinking']).stdout;
  assert.ok(!trNoMeta.includes('ADDITIONAL_METADATA'));
  assert.ok(trNoMeta.includes('(2 meta entries hidden'));
  assert.ok(trNoMeta.includes('[thinking] First read README and check repo status.'));

  // tools pairs sequentially and flags exit code != 0 and status=ERROR
  const toolRows = runOk([ANTIGRAVITY, 'tools', AG_FIXTURE, '--json'])
    .stdout.trim()
    .split(/\r?\n/)
    .map((l) => JSON.parse(l));
  assert.equal(toolRows.length, 4);
  assert.equal(toolRows[0].name, 'read_file');
  assert.equal(toolRows[0].isError, false);
  assert.equal(toolRows[1].name, 'run_command');
  assert.equal(toolRows[1].isError, true);
  assert.equal(toolRows[2].name, 'read_file');
  assert.equal(toolRows[2].isError, true);
  assert.equal(toolRows[3].name, 'run_command');
  assert.equal(toolRows[3].isError, false);

  // usage --json emits valid NDJSON
  const usageRows = runOk([ANTIGRAVITY, 'usage', AG_FIXTURE, '--json'])
    .stdout.trim()
    .split(/\r?\n/)
    .map((l) => JSON.parse(l));
  assert.equal(usageRows.length, 3);
  assert.equal(usageRows[0].usage.input_tokens, 1200);

  // get by idx and line
  const ev0 = JSON.parse(runOk([ANTIGRAVITY, 'get', AG_FIXTURE, '0']).stdout);
  assert.equal(ev0.kind, 'user');
  assert.equal(ev0.text, 'Inspect README and run git status.');
  const rawL2 = JSON.parse(runOk([ANTIGRAVITY, 'get', AG_FIXTURE, 'L2']).stdout);
  assert.equal(rawL2.type, 'PLANNER_RESPONSE');

  // grep and -i
  const grepOut = runOk([ANTIGRAVITY, 'grep', AG_FIXTURE, 'ENOENT']).stdout;
  assert.ok(grepOut.includes('⟦ENOENT⟧'));
  assert.equal(runOk([ANTIGRAVITY, 'grep', AG_FIXTURE, 'enoent', '-i']).stdout, grepOut);
});

test('antigravity: current resolution prefers transcript_full.jsonl, falls back to transcript.jsonl, and trims current turn', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'session-log-ag-'));
  try {
    const appData = path.join(tmp, 'antigravity-cli');
    const convId = 'aaaaaaaa-1111-4111-8111-111111111111';
    const logsDir = path.join(appData, 'brain', convId, '.system_generated', 'logs');
    fs.mkdirSync(logsDir, { recursive: true });
    const fullPath = path.join(logsDir, 'transcript_full.jsonl');
    const compactPath = path.join(logsDir, 'transcript.jsonl');
    fs.copyFileSync(path.join(HERE, AG_FIXTURE), fullPath);
    fs.writeFileSync(
      compactPath,
      JSON.stringify({
        step_index: 0,
        type: 'USER_INPUT',
        created_at: '2026-02-03T04:00:00Z',
        content: '<USER_REQUEST>\nFallback compact transcript.\n</USER_REQUEST>',
      }) + '\n'
    );

    const env = { ANTIGRAVITY_APP_DATA_DIR: appData, ANTIGRAVITY_CONVERSATION_ID: convId };

    // Prefers transcript_full.jsonl and trims current turn (L7)
    const trimmed = runOk([ANTIGRAVITY, 'user', 'current'], { env });
    assert.match(trimmed.stderr, /transcript_full\.jsonl \(via env id\)/);
    assert.match(trimmed.stderr, /current invocation excluded from L7/);
    assert.ok(trimmed.stdout.includes('Inspect README and run git status.'));
    assert.ok(!trimmed.stdout.includes('Now summarize this session.'));

    // --include-current restores full log
    const full = runOk([ANTIGRAVITY, 'user', 'current', '--include-current'], { env });
    assert.ok(full.stdout.includes('Now summarize this session.'));

    // Explicit path without env vars does NOT trim
    const explicitNoEnv = runOk([ANTIGRAVITY, 'user', fullPath]);
    assert.ok(explicitNoEnv.stdout.includes('Now summarize this session.'));

    // Fallback to transcript.jsonl when transcript_full.jsonl is removed
    fs.unlinkSync(fullPath);
    const fb = runOk([ANTIGRAVITY, 'user', 'current', '--include-current'], { env });
    assert.match(fb.stderr, /transcript\.jsonl \(via env id, fallback transcript\.jsonl\)/);
    assert.ok(fb.stdout.includes('Fallback compact transcript.'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('antigravity: env-less heuristic fallback scans CLI and IDE brain dirs', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'session-log-ag-heur-'));
  try {
    const ideLogs = path.join(tmp, '.gemini', 'antigravity', 'brain', 'bbbbbbbb-2222-4222-8222-222222222222', '.system_generated', 'logs');
    fs.mkdirSync(ideLogs, { recursive: true });
    fs.copyFileSync(path.join(HERE, AG_FIXTURE), path.join(ideLogs, 'transcript_full.jsonl'));

    const r = runOk([ANTIGRAVITY, 'summary', 'current'], {
      env: { HOME: tmp, USERPROFILE: tmp },
    });
    assert.match(r.stderr, /via heuristic:/);
    assert.ok(r.stdout.includes('bbbbbbbb-2222-4222-8222-222222222222'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// ---------- codex backend ----------

test('codex: summary, usage, tools, user, transcript, get, grep', () => {
  const sumJson = JSON.parse(runOk([CODEX, 'summary', CODEX_FIXTURE, '--json']).stdout.trim());
  assert.equal(sumJson.session.sessionIds[0], '33333333-3333-4333-8333-333333333333');
  assert.equal(sumJson.session.versions[0], '0.112.0');
  assert.equal(sumJson.session.gitBranches[0], 'feat/codex');
  assert.equal(sumJson.session.cwds[0], '/repo/demo');
  assert.equal(sumJson.conversation.userPrompts, 2);
  assert.equal(sumJson.conversation.commandOrMeta, 3);
  assert.equal(sumJson.conversation.assistantMessages, 2);
  assert.equal(sumJson.conversation.toolCalls, 3);
  assert.equal(sumJson.conversation.toolErrors, 1);
  // output_tokens must NOT double-count reasoning_output_tokens (120 + 45 = 165)
  assert.equal(sumJson.usageByModel['gpt-5.4'].input, 2000);
  assert.equal(sumJson.usageByModel['gpt-5.4'].cacheRead, 2000);
  assert.equal(sumJson.usageByModel['gpt-5.4'].cacheCreate, 200);
  assert.equal(sumJson.usageByModel['gpt-5.4'].output, 165);

  // user view excludes developer and non-human injections
  const userOut = runOk([CODEX, 'user', CODEX_FIXTURE]).stdout;
  assert.ok(userOut.includes('Check the package version and run tests.'));
  assert.ok(userOut.includes('Now parse the current codex session.'));
  assert.ok(!userOut.includes('Sandbox active.'));
  assert.ok(!userOut.includes('AGENTS.md'));
  assert.ok(!userOut.includes('<skill>'));

  // transcript --no-meta hides developer & harness injections; --thinking shows reasoning
  const trNoMeta = runOk([CODEX, 'transcript', CODEX_FIXTURE, '--no-meta', '--thinking']).stdout;
  assert.ok(!trNoMeta.includes('Sandbox active.'));
  assert.ok(!trNoMeta.includes('AGENTS.md'));
  assert.ok(!trNoMeta.includes('<skill>'));
  assert.ok(trNoMeta.includes('(3 meta entries hidden'));
  assert.ok(trNoMeta.includes('[thinking] Read package.json then run npm test.'));

  // tools pairs by call_id and flags non-zero exit code
  const toolRows = runOk([CODEX, 'tools', CODEX_FIXTURE, '--json'])
    .stdout.trim()
    .split(/\r?\n/)
    .map((l) => JSON.parse(l));
  assert.equal(toolRows.length, 3);
  assert.equal(toolRows[0].toolUseId, 'call_1');
  assert.equal(toolRows[0].isError, false);
  assert.equal(toolRows[1].toolUseId, 'call_2');
  assert.equal(toolRows[1].isError, true);

  // usage --json
  const usageRows = runOk([CODEX, 'usage', CODEX_FIXTURE, '--json'])
    .stdout.trim()
    .split(/\r?\n/)
    .map((l) => JSON.parse(l));
  assert.equal(usageRows.length, 2);
  assert.equal(usageRows[0].usage.output_tokens, 120);

  // get & grep
  const ev2 = JSON.parse(runOk([CODEX, 'get', CODEX_FIXTURE, '2']).stdout);
  assert.equal(ev2.kind, 'user');
  assert.equal(ev2.text, 'Check the package version and run tests.');
  const grepOut = runOk([CODEX, 'grep', CODEX_FIXTURE, 'AssertionError']).stdout;
  assert.ok(grepOut.includes('⟦AssertionError⟧'));
  assert.equal(runOk([CODEX, 'grep', CODEX_FIXTURE, 'assertionerror', '-i']).stdout, grepOut);
});

test('codex: forked session reports forked_from_id in single-file mode without chasing parent', () => {
  const sumText = runOk([CODEX, 'summary', CODEX_FORK_FIXTURE]).stdout;
  assert.ok(sumText.includes('forked  33333333-3333-4333-8333-333333333333'));
  const sumJson = JSON.parse(runOk([CODEX, 'summary', CODEX_FORK_FIXTURE, '--json']).stdout.trim());
  assert.equal(sumJson.session.forkedFromId, '33333333-3333-4333-8333-333333333333');
  assert.equal(sumJson.conversation.userPrompts, 1);
  assert.equal(sumJson.conversation.assistantMessages, 1);
});

test('codex: current resolution via $CODEX_THREAD_ID and cwd heuristic (excluding tui_side_chat) + suffix trim', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'session-log-codex-'));
  try {
    const project = path.join(tmp, 'proj');
    fs.mkdirSync(project, { recursive: true });
    const codexHome = path.join(tmp, 'codex-home');
    const dayDir = path.join(codexHome, 'sessions', '2026', '03', '04');
    fs.mkdirSync(dayDir, { recursive: true });

    const mainId = '33333333-3333-4333-8333-333333333333';
    const mainFile = path.join(dayDir, `rollout-2026-03-04T05-06-07-${mainId}.jsonl`);
    const mainRaw = fs.readFileSync(path.join(HERE, CODEX_FIXTURE), 'utf8').replaceAll('/repo/demo', project.replace(/\\/g, '\\\\'));
    fs.writeFileSync(mainFile, mainRaw, 'utf8');

    // Create a newer tui_side_chat file with the same cwd — heuristic must skip it!
    const sideId = '44444444-4444-4444-8444-444444444444';
    const sideFile = path.join(dayDir, `rollout-2026-03-04T06-00-00-${sideId}.jsonl`);
    const sideRaw = fs.readFileSync(path.join(HERE, CODEX_FORK_FIXTURE), 'utf8').replaceAll('/repo/demo', project.replace(/\\/g, '\\\\'));
    fs.writeFileSync(sideFile, sideRaw, 'utf8');
    const future = new Date(Date.now() + 60_000);
    fs.utimesSync(sideFile, future, future);

    // 1. Resolution via $CODEX_THREAD_ID + current-turn suffix trim
    const envWithId = { CODEX_HOME: codexHome, CODEX_THREAD_ID: mainId };
    const trimmed = runOk([CODEX, 'user', 'current'], { cwd: project, env: envWithId });
    assert.match(trimmed.stderr, /via env id/);
    assert.match(trimmed.stderr, /current invocation excluded from L15/);
    assert.ok(trimmed.stdout.includes('Check the package version and run tests.'));
    assert.ok(!trimmed.stdout.includes('Now parse the current codex session.'));

    // --include-current restores it
    const full = runOk([CODEX, 'user', 'current', '--include-current'], { cwd: project, env: envWithId });
    assert.ok(full.stdout.includes('Now parse the current codex session.'));

    // Explicit path without env id does NOT trim
    const explicitNoEnv = runOk([CODEX, 'user', mainFile], { cwd: project, env: { CODEX_HOME: codexHome } });
    assert.ok(explicitNoEnv.stdout.includes('Now parse the current codex session.'));

    // 2. Heuristic fallback via cwd skips newer tui_side_chat and picks mainFile
    const heur = runOk([CODEX, 'summary', 'current'], { cwd: project, env: { CODEX_HOME: codexHome } });
    assert.match(heur.stderr, /via heuristic: newest matching cwd/);
    assert.ok(heur.stdout.includes(mainId));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// ---------- multi-backend export orchestration ----------

test('export supports antigravity (agy) and codex (codex-cli) with --views and --include-current', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'session-log-export-multi-'));
  try {
    // 1. Antigravity via alias "agy" with current + --include-current passthrough
    const agAppData = path.join(tmp, 'ag-data');
    const agId = 'cccccccc-3333-4333-8333-333333333333';
    const agLogs = path.join(agAppData, 'brain', agId, '.system_generated', 'logs');
    fs.mkdirSync(agLogs, { recursive: true });
    fs.copyFileSync(path.join(HERE, AG_FIXTURE), path.join(agLogs, 'transcript_full.jsonl'));
    const agOut = path.join(tmp, 'out-ag');
    const agEnv = { ANTIGRAVITY_APP_DATA_DIR: agAppData, ANTIGRAVITY_CONVERSATION_ID: agId };

    runOk([EXPORT, 'agy', 'current', '--out', agOut], { env: agEnv });
    const agExpected = [
      `${agId}-summary.md`,
      `${agId}-tools.md`,
      `${agId}-transcript.md`,
      `${agId}-usage.md`,
      `${agId}-user.md`,
    ];
    assert.deepEqual(fs.readdirSync(agOut).sort(), agExpected);
    const agTr = fs.readFileSync(path.join(agOut, `${agId}-transcript.md`), 'utf8');
    assert.ok(!agTr.includes('→ read_file'));
    assert.ok(!agTr.includes('ADDITIONAL_METADATA'));
    assert.ok(!agTr.includes('Now summarize this session.'));

    // With --include-current and --views subset
    runOk([EXPORT, 'antigravity', 'current', '--out', agOut, '--views', 'user', '--include-current'], { env: agEnv });
    const agUserFull = fs.readFileSync(path.join(agOut, `${agId}-user.md`), 'utf8');
    assert.ok(agUserFull.includes('Now summarize this session.'));

    // 2. Codex via alias "codex-cli"
    const codexOut = path.join(tmp, 'out-codex');
    const codexId = '33333333-3333-4333-8333-333333333333';
    runOk([EXPORT, 'codex-cli', CODEX_FIXTURE, '--out', codexOut]);
    const codexExpected = [
      `${codexId}-summary.md`,
      `${codexId}-tools.md`,
      `${codexId}-transcript.md`,
      `${codexId}-usage.md`,
      `${codexId}-user.md`,
    ];
    assert.deepEqual(fs.readdirSync(codexOut).sort(), codexExpected);
    const codexTr = fs.readFileSync(path.join(codexOut, `${codexId}-transcript.md`), 'utf8');
    assert.ok(!codexTr.includes('→ shell_command'));
    assert.ok(!codexTr.includes('Sandbox active.'));
    assert.ok(!codexTr.includes('AGENTS.md'));

    // 3. Unknown backend error lists all three backends
    const bad = run([EXPORT, 'unknown-agent', FIXTURE, '--out', tmp]);
    assert.notEqual(bad.status, 0);
    assert.match(bad.stderr, /claude-code/);
    assert.match(bad.stderr, /antigravity/);
    assert.match(bad.stderr, /codex/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
