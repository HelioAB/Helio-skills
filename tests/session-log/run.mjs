#!/usr/bin/env node
// Isolated CLI & shared-renderer acceptance tests for session-log.
// Runs in tests/session-log/ reusing fixtures from skills/session-log/tests/fixtures/.
// Zero dependencies, Node >= 18.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { loadSessionView, renderSessionView } from '../../skills/session-log/scripts/lib/cli.mjs';
import { backend as claudeBackend } from '../../skills/session-log/scripts/claude-code.mjs';
import { backend as antigravityBackend } from '../../skills/session-log/scripts/antigravity.mjs';
import { backend as codexBackend } from '../../skills/session-log/scripts/codex.mjs';
import { runExport } from '../../skills/session-log/scripts/export.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const SCRIPTS = path.join(ROOT, 'skills', 'session-log', 'scripts');
const FIXTURES = path.join(ROOT, 'skills', 'session-log', 'tests', 'fixtures');

const CLAUDE = path.join(SCRIPTS, 'claude-code.mjs');
const ANTIGRAVITY = path.join(SCRIPTS, 'antigravity.mjs');
const CODEX = path.join(SCRIPTS, 'codex.mjs');
const EXPORT = path.join(SCRIPTS, 'export.mjs');

const MINIMAL_FIXTURE = path.join(FIXTURES, 'minimal.jsonl');
const AG_FIXTURE = path.join(FIXTURES, 'antigravity-full.jsonl');
const CODEX_FIXTURE = path.join(FIXTURES, 'codex-rollout.jsonl');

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

function makeTmp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

const HOST_ENV_KEYS = [
  'CLAUDE_CODE_SESSION_ID',
  'CLAUDE_CONFIG_DIR',
  'ANTIGRAVITY_APP_DATA_DIR',
  'ANTIGRAVITY_CONVERSATION_ID',
  'CODEX_THREAD_ID',
  'CODEX_HOME',
];

const ISOLATED_HOME = makeTmp('session-log-host-home-');
process.on('exit', () => {
  try {
    fs.rmSync(ISOLATED_HOME, { recursive: true, force: true });
  } catch {}
});

function withIsolatedHostEnv(overrides, fn) {
  const keys = [...new Set(['TZ', 'HOME', 'USERPROFILE', ...HOST_ENV_KEYS, ...Object.keys(overrides || {})])];
  const saved = new Map(keys.map((k) => [k, process.env[k]]));
  try {
    process.env.TZ = 'UTC';
    process.env.HOME = ISOLATED_HOME;
    process.env.USERPROFILE = ISOLATED_HOME;
    for (const k of HOST_ENV_KEYS) delete process.env[k];
    for (const [k, v] of Object.entries(overrides || {})) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    return fn();
  } finally {
    for (const [k, v] of saved) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

function run(args, { cwd = HERE, env = {}, input } = {}) {
  const base = {
    ...process.env,
    TZ: 'UTC',
    HOME: ISOLATED_HOME,
    USERPROFILE: ISOLATED_HOME,
  };
  for (const k of HOST_ENV_KEYS) delete base[k];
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
  assert.equal(r.status, 0, `exit ${r.status}\nstderr:\n${r.stderr}\nstdout:\n${r.stdout}`);
  return r;
}

const norm = (s) => s.replace(/\r\n/g, '\n');

test('Claude user and summary keep markup prompts and exclude command wrappers and meta', () => {
  const file = path.join(ISOLATED_HOME, 'markup.jsonl');
  const prompts = ['<div>Why is this hidden?</div>', '<xml/> Is this valid?'];
  const messages = [
    { content: prompts[0] },
    { content: '  <command-name>/help</command-name>' },
    { content: [{ type: 'text', text: '<local-command-stdout>help</local-command-stdout>' }] },
    { content: 'injected', isMeta: true },
    { content: [{ type: 'text', text: prompts[1] }] },
  ];
  fs.writeFileSync(file, messages.map(({ content, isMeta }) =>
    JSON.stringify({ type: 'user', isMeta, message: { role: 'user', content } })).join('\n'));
  const users = runOk([CLAUDE, 'user', file, '--json']).stdout.trim().split('\n').map(JSON.parse);
  assert.deepEqual(users.map(e => e.text), prompts);
  assert.deepEqual(users.map(e => e.idx), [0, 4]);
  assert.equal(JSON.parse(runOk([CLAUDE, 'summary', file, '--json']).stdout).conversation.userPrompts, users.length);
  const full = runOk([CLAUDE, 'user', file, '--full']).stdout;
  assert.doesNotMatch(full, /command-name|local-command|injected/);
  for (const prompt of prompts) assert.ok(full.includes(prompt));
});

test('compact summary lookup preserves event index and full text beyond the preview', () => {
  const file = path.join(ISOLATED_HOME, 'compact.jsonl');
  const summary = 'detail '.repeat(50) + 'END';
  fs.writeFileSync(file, [
    JSON.stringify({ type: 'user', message: { role: 'user', content: 'Question' } }),
    JSON.stringify({ type: 'summary', summary }),
  ].join('\n'));
  const args = [CLAUDE, 'transcript', file, '--only', 'compact-summary'];
  assert.doesNotMatch(runOk(args).stdout, /END/);
  const record = JSON.parse(runOk([...args, '--json', '--max-len', '5']).stdout);
  assert.equal(record.idx, 1);
  assert.equal(record.text, summary);
  assert.equal(JSON.parse(runOk([CLAUDE, 'get', file, String(record.idx)]).stdout).text, summary);
});

// ========== Ticket 01: Shared view rendering & CLI parity ==========

test('T01: shared renderSessionView matches standalone CLI byte-for-byte in any order and on repeat', () => {
  withIsolatedHostEnv({}, () => {
    const cases = [
      { name: 'claude-code', script: CLAUDE, backend: claudeBackend, fixture: MINIMAL_FIXTURE },
      { name: 'antigravity', script: ANTIGRAVITY, backend: antigravityBackend, fixture: AG_FIXTURE },
      { name: 'codex', script: CODEX, backend: codexBackend, fixture: CODEX_FIXTURE },
    ];
    const views = ['summary', 'transcript', 'user', 'tools', 'usage'];

    for (const c of cases) {
      const loaded = loadSessionView(c.backend, c.fixture, {});
      const cliOut = {};
      for (const v of views) {
        const extra = v === 'transcript' ? ['--no-tools', '--no-meta'] : [];
        cliOut[v] = norm(runOk([c.script, v, c.fixture, ...extra]).stdout);
      }

      // Forward order
      for (const v of views) {
        const vOpts = v === 'transcript' ? { noTools: true, noMeta: true } : {};
        const rendered = norm(renderSessionView(c.backend, loaded, v, vOpts).out);
        assert.equal(rendered, cliOut[v], `${c.name} ${v} forward mismatch`);
      }

      // Reverse order + repeated render
      for (const v of [...views].reverse()) {
        const vOpts = v === 'transcript' ? { noTools: true, noMeta: true } : {};
        const r1 = norm(renderSessionView(c.backend, loaded, v, vOpts).out);
        const r2 = norm(renderSessionView(c.backend, loaded, v, vOpts).out);
        assert.equal(r1, cliOut[v], `${c.name} ${v} reverse mismatch`);
        assert.equal(r2, cliOut[v], `${c.name} ${v} repeat mismatch`);
      }
    }
  });
});

test('T01: standalone CLI error handling for missing file, invalid command, and invalid event ref', () => {
  for (const script of [CLAUDE, ANTIGRAVITY, CODEX]) {
    assert.notEqual(run([script, 'invalid-cmd', MINIMAL_FIXTURE]).status, 0);
    assert.notEqual(run([script, 'summary', path.join(FIXTURES, 'nonexistent.jsonl')]).status, 0);
    assert.notEqual(run([script, 'get', MINIMAL_FIXTURE, '99999']).status, 0);
    assert.notEqual(run([script, 'get', MINIMAL_FIXTURE, 'L99999']).status, 0);
  }
});

test('T01: export aliases work for all three backends', () => {
  const tmp = makeTmp('session-log-t01-');
  try {
    for (const [alias, fixture] of [
      ['cc', MINIMAL_FIXTURE],
      ['claude', MINIMAL_FIXTURE],
      ['agy', AG_FIXTURE],
      ['codex-cli', CODEX_FIXTURE],
    ]) {
      const outDir = path.join(tmp, alias);
      const r = runOk([EXPORT, alias, fixture, '--out', outDir, '--views', 'summary,transcript']);
      const files = r.stdout.trim().split(/\r?\n/).filter(Boolean);
      assert.equal(files.length, 2);
      for (const f of files) assert.ok(fs.existsSync(f), `${f} should exist`);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// ========== Ticket 02: Claude Code current session identity ==========

function setupParallelClaudeProject() {
  const tmp = makeTmp('session-log-t02-');
  const project = path.join(tmp, 'project');
  fs.mkdirSync(project, { recursive: true });
  const realProject = fs.realpathSync.native(project);
  const config = path.join(tmp, 'claude');
  const munge = (p) => p.replace(/[^A-Za-z0-9]/g, '-');
  const projDir = path.join(config, 'projects', munge(realProject));
  fs.mkdirSync(projDir, { recursive: true });

  const idA = 'aaaa1111-1111-4111-8111-111111111111';
  const idB = 'bbbb2222-2222-4222-8222-222222222222';
  const raw = fs.readFileSync(MINIMAL_FIXTURE, 'utf8');
  const rawA = raw
    .replaceAll('11111111-1111-4111-8111-111111111111', idA)
    .replaceAll('Show me how the fixture parser handles tool calls.', 'MARKER_A_OLD_PROMPT')
    .replaceAll('Now run the transcript parser.', 'MARKER_A_CURRENT_PROMPT');
  const rawB = raw
    .replaceAll('11111111-1111-4111-8111-111111111111', idB)
    .replaceAll('Show me how the fixture parser handles tool calls.', 'MARKER_B_OLD_PROMPT')
    .replaceAll('Now run the transcript parser.', 'MARKER_B_CURRENT_PROMPT');

  const fileA = path.join(projDir, `${idA}.jsonl`);
  const fileB = path.join(projDir, `${idB}.jsonl`);
  fs.writeFileSync(fileA, rawA, 'utf8');
  fs.writeFileSync(fileB, rawB, 'utf8');

  // Make B newer than A (within freshness window)
  const now = Date.now();
  fs.utimesSync(fileA, new Date(now - 5000), new Date(now - 5000));
  fs.utimesSync(fileB, new Date(now - 1000), new Date(now - 1000));

  return { tmp, project: realProject, config, projDir, idA, idB, fileA, fileB };
}

test('T02: parallel Claude sessions — env ID A always resolves A even when B is newer', () => {
  const ctx = setupParallelClaudeProject();
  try {
    const env = { CLAUDE_CONFIG_DIR: ctx.config, CLAUDE_CODE_SESSION_ID: ctx.idA };

    // Query current -> A, trimmed
    const q = runOk([CLAUDE, 'user', 'current'], { cwd: ctx.project, env });
    assert.ok(q.stdout.includes('MARKER_A_OLD_PROMPT'));
    assert.ok(!q.stdout.includes('MARKER_A_CURRENT_PROMPT'));
    assert.ok(!q.stdout.includes('MARKER_B_OLD_PROMPT'));
    assert.match(q.stderr, /via env id/);

    // Export current -> only A
    const outDir = path.join(ctx.tmp, 'export-a');
    runOk([EXPORT, 'claude-code', 'current', '--out', outDir, '--views', 'user,summary'], {
      cwd: ctx.project,
      env,
    });
    const files = fs.readdirSync(outDir);
    const userFile = files.find((f) => f.endsWith('-user.md'));
    assert.ok(userFile);
    const userContent = fs.readFileSync(path.join(outDir, userFile), 'utf8');
    assert.ok(userContent.includes('MARKER_A_OLD_PROMPT'));
    assert.ok(!userContent.includes('MARKER_A_CURRENT_PROMPT'));
    assert.ok(!userContent.includes('MARKER_B_OLD_PROMPT'));

    // Explicit A -> trimmed; Explicit B (e.g. after --resume/--continue with stale env ID A) -> NOT trimmed
    const expA = runOk([CLAUDE, 'user', ctx.fileA], { cwd: ctx.project, env });
    assert.ok(expA.stdout.includes('MARKER_A_OLD_PROMPT'));
    assert.ok(!expA.stdout.includes('MARKER_A_CURRENT_PROMPT'));

    const expB = runOk([CLAUDE, 'user', ctx.fileB], { cwd: ctx.project, env });
    assert.ok(expB.stdout.includes('MARKER_B_OLD_PROMPT'));
    assert.ok(expB.stdout.includes('MARKER_B_CURRENT_PROMPT'));
  } finally {
    fs.rmSync(ctx.tmp, { recursive: true, force: true });
  }
});

test('T02: unset env ID uses newest project candidate with stderr note; explicit file does not trim', () => {
  const ctx = setupParallelClaudeProject();
  try {
    const env = { CLAUDE_CONFIG_DIR: ctx.config };
    const q = runOk([CLAUDE, 'user', 'current'], { cwd: ctx.project, env });
    assert.ok(q.stdout.includes('MARKER_B_OLD_PROMPT'));
    assert.ok(!q.stdout.includes('MARKER_B_CURRENT_PROMPT'));
    assert.match(q.stderr, /via heuristic:/);

    const expB = runOk([CLAUDE, 'user', ctx.fileB], { cwd: ctx.project, env });
    assert.ok(expB.stdout.includes('MARKER_B_OLD_PROMPT'));
    assert.ok(expB.stdout.includes('MARKER_B_CURRENT_PROMPT'));
  } finally {
    fs.rmSync(ctx.tmp, { recursive: true, force: true });
  }
});

test('T02: unmatched env ID fails nonzero and does not read or export other sessions', () => {
  const ctx = setupParallelClaudeProject();
  try {
    const env = {
      CLAUDE_CONFIG_DIR: ctx.config,
      CLAUDE_CODE_SESSION_ID: 'deadbeef-0000-4000-8000-000000000000',
    };
    const q = run([CLAUDE, 'user', 'current'], { cwd: ctx.project, env });
    assert.notEqual(q.status, 0);
    assert.match(q.stderr, /cannot resolve the current session/);
    assert.ok(!q.stdout.includes('MARKER_A'));
    assert.ok(!q.stdout.includes('MARKER_B'));

    const outDir = path.join(ctx.tmp, 'export-missing');
    const ex = run([EXPORT, 'claude-code', 'current', '--out', outDir], { cwd: ctx.project, env });
    assert.notEqual(ex.status, 0);
    assert.ok(!fs.existsSync(outDir) || fs.readdirSync(outDir).length === 0);
  } finally {
    fs.rmSync(ctx.tmp, { recursive: true, force: true });
  }
});

// ========== Ticket 03: Current turn boundary ==========

test('T03: Codex review repro — keeps #2, #7, #10 before/after/multi tool calls; --include-current shows #12', () => {
  const tmp = makeTmp('session-log-t03-codex-');
  try {
    const codexHome = path.join(tmp, 'codex-home');
    const dayDir = path.join(codexHome, 'sessions', '2026', '03', '04');
    fs.mkdirSync(dayDir, { recursive: true });
    const id = '33333333-3333-4333-8333-333333333333';
    const file = path.join(dayDir, `rollout-2026-03-04T05-06-07-${id}.jsonl`);
    const base = fs.readFileSync(CODEX_FIXTURE, 'utf8').trimEnd();
    const extraMiddleAndCurrent = [
      JSON.stringify({
        timestamp: '2026-03-04T05:08:00Z',
        type: 'response_item',
        payload: {
          type: 'message',
          role: 'user',
          internal_chat_message_metadata_passthrough: { content_item_kinds: ['user.text'] },
          content: [{ type: 'input_text', text: 'keep-middle' }],
        },
      }),
      JSON.stringify({
        timestamp: '2026-03-04T05:08:01Z',
        type: 'response_item',
        payload: {
          type: 'message',
          role: 'assistant',
          content: [{ type: 'output_text', text: 'ok' }],
        },
      }),
      JSON.stringify({
        timestamp: '2026-03-04T05:09:00Z',
        type: 'response_item',
        payload: {
          type: 'message',
          role: 'user',
          internal_chat_message_metadata_passthrough: { content_item_kinds: ['user.text'] },
          content: [{ type: 'input_text', text: 'current-request' }],
        },
      }),
    ].join('\n');

    const env = { CODEX_HOME: codexHome, CODEX_THREAD_ID: id };

    const assertBoundary = (label) => {
      const users = runOk([CODEX, 'user', 'current', '--json'], { env })
        .stdout.trim()
        .split(/\r?\n/)
        .map((l) => JSON.parse(l));
      assert.deepEqual(
        users.map((u) => u.idx),
        [2, 7, 10],
        `${label}: user indices`
      );
      assert.ok(users.some((u) => u.text === 'keep-middle'), `${label}: keep-middle visible`);
      assert.ok(!users.some((u) => u.text === 'current-request'), `${label}: current-request hidden`);

      const fullUsers = runOk([CODEX, 'user', 'current', '--include-current', '--json'], { env })
        .stdout.trim()
        .split(/\r?\n/)
        .map((l) => JSON.parse(l));
      assert.deepEqual(
        fullUsers.map((u) => u.idx),
        [2, 7, 10, 12],
        `${label}: full user indices`
      );

      // grep, get, and export share exact boundary and preserve original idx/line
      assert.ok(runOk([CODEX, 'grep', 'current', 'keep-middle'], { env }).stdout.includes('#10'));
      assert.equal(runOk([CODEX, 'grep', 'current', 'current-request'], { env }).stdout.trim(), '');
      assert.ok(
        runOk([CODEX, 'grep', 'current', 'current-request', '--include-current'], { env }).stdout.includes('#12')
      );

      const got10 = JSON.parse(runOk([CODEX, 'get', 'current', '10'], { env }).stdout);
      assert.equal(got10.idx, 10);
      assert.equal(got10.line, 19);
      assert.equal(got10.text, 'keep-middle');
      const gotL19 = JSON.parse(runOk([CODEX, 'get', 'current', 'L19'], { env }).stdout);
      assert.equal(gotL19.line, 19);
      assert.notEqual(run([CODEX, 'get', 'current', '12'], { env }).status, 0);
      assert.equal(
        JSON.parse(runOk([CODEX, 'get', 'current', '12', '--include-current'], { env }).stdout).text,
        'current-request'
      );

      const outDir = path.join(tmp, `export-${label}`);
      runOk([EXPORT, 'codex', 'current', '--out', outDir, '--views', 'user'], { env });
      const exportedUser = fs.readFileSync(
        path.join(outDir, fs.readdirSync(outDir)[0]),
        'utf8'
      );
      assert.ok(exportedUser.includes('#10'));
      assert.ok(exportedUser.includes('keep-middle'));
      assert.ok(!exportedUser.includes('current-request'));
    };

    // Case 1: current tool call NOT yet written
    fs.writeFileSync(file, `${base}\n${extraMiddleAndCurrent}\n`, 'utf8');
    assertBoundary('before-tool-call');

    // Case 2: current tool call + harness injection written
    const call1 = [
      JSON.stringify({
        timestamp: '2026-03-04T05:09:01Z',
        type: 'response_item',
        payload: {
          type: 'function_call',
          call_id: 'call_cur_1',
          name: 'shell_command',
          arguments: '{"command":"node skills/session-log/scripts/codex.mjs user current"}',
        },
      }),
      JSON.stringify({
        timestamp: '2026-03-04T05:09:02Z',
        type: 'response_item',
        payload: {
          type: 'function_call_output',
          call_id: 'call_cur_1',
          output: 'ok',
        },
      }),
      JSON.stringify({
        timestamp: '2026-03-04T05:09:03Z',
        type: 'response_item',
        payload: {
          type: 'message',
          role: 'user',
          internal_chat_message_metadata_passthrough: { content_item_kinds: ['skills.selected_skill_instructions'] },
          content: [{ type: 'input_text', text: '<skill>injected</skill>' }],
        },
      }),
    ].join('\n');
    fs.appendFileSync(file, `${call1}\n`, 'utf8');
    assertBoundary('after-first-tool-call');

    // Case 3: consecutive tool calls in same current turn
    const call2 = JSON.stringify({
      timestamp: '2026-03-04T05:09:04Z',
      type: 'response_item',
      payload: {
        type: 'function_call',
        call_id: 'call_cur_2',
        name: 'shell_command',
        arguments: '{"command":"node skills/session-log/scripts/codex.mjs summary current"}',
      },
    });
    fs.appendFileSync(file, `${call2}\n`, 'utf8');
    assertBoundary('consecutive-tool-calls');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T03: Claude Code trims at last real request (incl. slash command + meta), ignoring sidechain and tool_result', () => {
  const tmp = makeTmp('session-log-t03-claude-');
  try {
    const project = path.join(tmp, 'proj');
    fs.mkdirSync(project, { recursive: true });
    const realProject = fs.realpathSync.native(project);
    const config = path.join(tmp, 'claude');
    const id = 'cccc1111-1111-4111-8111-111111111111';
    const dir = path.join(config, 'projects', realProject.replace(/[^A-Za-z0-9]/g, '-'));
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${id}.jsonl`);
    const base = fs.readFileSync(MINIMAL_FIXTURE, 'utf8').trimEnd().replaceAll('11111111-1111-4111-8111-111111111111', id);

    // Append middle turn, then current slash command + attached isMeta + sidechain user + tool_result
    const appended = [
      JSON.stringify({
        type: 'user',
        message: { role: 'user', content: 'MIDDLE_CLAUDE_PROMPT' },
        uuid: 'cccc-0015',
        sessionId: id,
        timestamp: '2026-01-02T03:06:00.000Z',
      }),
      JSON.stringify({
        type: 'assistant',
        message: { id: 'msg_mid', model: 'claude-sonnet-5-5', role: 'assistant', content: [{ type: 'text', text: 'Middle reply.' }] },
        uuid: 'cccc-0016',
        sessionId: id,
        timestamp: '2026-01-02T03:06:01.000Z',
      }),
      JSON.stringify({
        type: 'user',
        message: { role: 'user', content: '<command-name>/session-log</command-name>\n<command-args>CURRENT_SLASH</command-args>' },
        uuid: 'cccc-0017',
        sessionId: id,
        timestamp: '2026-01-02T03:07:00.000Z',
      }),
      JSON.stringify({
        type: 'user',
        isMeta: true,
        message: { role: 'user', content: 'CURRENT_META_BODY' },
        uuid: 'cccc-0018',
        sessionId: id,
        timestamp: '2026-01-02T03:07:01.000Z',
      }),
      JSON.stringify({
        type: 'user',
        isSidechain: true,
        message: { role: 'user', content: 'SIDECHAIN_USER_PROMPT' },
        uuid: 'cccc-0019',
        sessionId: id,
        timestamp: '2026-01-02T03:07:02.000Z',
      }),
      JSON.stringify({
        type: 'user',
        message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_99', content: 'TOOL_RESULT_BODY' }] },
        uuid: 'cccc-0020',
        sessionId: id,
        timestamp: '2026-01-02T03:07:03.000Z',
      }),
    ].join('\n');

    fs.writeFileSync(file, `${base}\n${appended}\n`, 'utf8');
    const env = { CLAUDE_CONFIG_DIR: config, CLAUDE_CODE_SESSION_ID: id };

    const out = runOk([CLAUDE, 'user', 'current'], { cwd: realProject, env }).stdout;
    assert.ok(out.includes('Now run the transcript parser.')); // old invocation turn kept!
    assert.ok(out.includes('MIDDLE_CLAUDE_PROMPT')); // middle turn kept!
    assert.ok(!out.includes('CURRENT_SLASH'));
    assert.ok(!out.includes('CURRENT_META_BODY'));
    assert.ok(!out.includes('SIDECHAIN_USER_PROMPT'));

    const full = runOk([CLAUDE, 'user', 'current', '--include-current'], { cwd: realProject, env }).stdout;
    assert.equal(full, out); // --include-current does not disable user filtering
    const transcript = (extra) => runOk([CLAUDE, 'transcript', 'current', ...extra], { cwd: realProject, env }).stdout;
    assert.doesNotMatch(transcript([]), /CURRENT_SLASH|CURRENT_META_BODY/);
    const untrimmed = transcript(['--include-current']);
    assert.match(untrimmed, /CURRENT_SLASH/);
    assert.match(untrimmed, /CURRENT_META_BODY/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T03: Antigravity trims at last real USER_REQUEST, ignoring meta-only USER_INPUT and GENERIC', () => {
  const tmp = makeTmp('session-log-t03-ag-');
  try {
    const appData = path.join(tmp, 'ag');
    const id = 'dddd1111-1111-4111-8111-111111111111';
    const logsDir = path.join(appData, 'brain', id, '.system_generated', 'logs');
    fs.mkdirSync(logsDir, { recursive: true });
    const file = path.join(logsDir, 'transcript_full.jsonl');
    const base = fs.readFileSync(AG_FIXTURE, 'utf8').trimEnd();
    const appended = [
      JSON.stringify({
        step_index: 9,
        type: 'USER_INPUT',
        created_at: '2026-02-03T04:07:00Z',
        content: '<USER_REQUEST>\nMIDDLE_AG_PROMPT\n</USER_REQUEST>',
      }),
      JSON.stringify({
        step_index: 10,
        type: 'PLANNER_RESPONSE',
        created_at: '2026-02-03T04:07:01Z',
        model: 'gemini-3-pro',
        content: 'Middle answer.',
      }),
      JSON.stringify({
        step_index: 11,
        type: 'USER_INPUT',
        created_at: '2026-02-03T04:08:00Z',
        content: '<USER_REQUEST>\nCURRENT_AG_PROMPT\n</USER_REQUEST>',
      }),
      JSON.stringify({
        step_index: 12,
        type: 'USER_INPUT',
        created_at: '2026-02-03T04:08:01Z',
        content: '<ADDITIONAL_METADATA>\nmeta only\n</ADDITIONAL_METADATA>',
      }),
      JSON.stringify({
        step_index: 13,
        type: 'GENERIC',
        status: 'DONE',
        created_at: '2026-02-03T04:08:02Z',
        content: 'tool result',
      }),
    ].join('\n');
    fs.writeFileSync(file, `${base}\n${appended}\n`, 'utf8');
    const env = { ANTIGRAVITY_APP_DATA_DIR: appData, ANTIGRAVITY_CONVERSATION_ID: id };

    const out = runOk([ANTIGRAVITY, 'user', 'current'], { env }).stdout;
    assert.ok(out.includes('Now summarize this session.')); // old invocation turn kept!
    assert.ok(out.includes('MIDDLE_AG_PROMPT'));
    assert.ok(!out.includes('CURRENT_AG_PROMPT'));

    const full = runOk([ANTIGRAVITY, 'user', 'current', '--include-current'], { env }).stdout;
    assert.ok(full.includes('CURRENT_AG_PROMPT'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T03: logs without any real user request retain full log when trimmed', () => {
  const tmp = makeTmp('session-log-t03-no-user-');
  try {
    // Claude Code: only assistant + meta user
    const cProj = path.join(tmp, 'cproj');
    fs.mkdirSync(cProj, { recursive: true });
    const realCProj = fs.realpathSync.native(cProj);
    const cCfg = path.join(tmp, 'ccfg');
    const cId = 'eeee1111-1111-4111-8111-111111111111';
    const cDir = path.join(cCfg, 'projects', realCProj.replace(/[^A-Za-z0-9]/g, '-'));
    fs.mkdirSync(cDir, { recursive: true });
    fs.writeFileSync(
      path.join(cDir, `${cId}.jsonl`),
      JSON.stringify({
        type: 'assistant',
        message: { id: 'm1', model: 'claude-sonnet-5-5', role: 'assistant', content: [{ type: 'text', text: 'ONLY_ASSISTANT_CLAUDE' }] },
        uuid: 'u1',
        sessionId: cId,
        timestamp: '2026-01-02T03:00:00Z',
      }) + '\n'
    );
    const cOut = runOk([CLAUDE, 'transcript', 'current'], {
      cwd: realCProj,
      env: { CLAUDE_CONFIG_DIR: cCfg, CLAUDE_CODE_SESSION_ID: cId },
    });
    assert.ok(cOut.stdout.includes('ONLY_ASSISTANT_CLAUDE'));

    // Codex: only developer message + assistant
    const xHome = path.join(tmp, 'xhome');
    const xDir = path.join(xHome, 'sessions', '2026', '03', '04');
    fs.mkdirSync(xDir, { recursive: true });
    const xId = 'eeee2222-2222-4222-8222-222222222222';
    fs.writeFileSync(
      path.join(xDir, `rollout-2026-03-04T05-00-00-${xId}.jsonl`),
      [
        JSON.stringify({ timestamp: '2026-03-04T05:00:00Z', type: 'session_meta', payload: { id: xId, cwd: '/demo' } }),
        JSON.stringify({ timestamp: '2026-03-04T05:00:01Z', type: 'response_item', payload: { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'ONLY_ASSISTANT_CODEX' }] } }),
      ].join('\n') + '\n'
    );
    const xOut = runOk([CODEX, 'transcript', 'current'], {
      env: { CODEX_HOME: xHome, CODEX_THREAD_ID: xId },
    });
    assert.ok(xOut.stdout.includes('ONLY_ASSISTANT_CODEX'));

    // Antigravity: only meta USER_INPUT + PLANNER_RESPONSE
    const aApp = path.join(tmp, 'aapp');
    const aId = 'eeee3333-3333-4333-8333-333333333333';
    const aDir = path.join(aApp, 'brain', aId, '.system_generated', 'logs');
    fs.mkdirSync(aDir, { recursive: true });
    fs.writeFileSync(
      path.join(aDir, 'transcript_full.jsonl'),
      [
        JSON.stringify({ step_index: 0, type: 'USER_INPUT', created_at: '2026-02-03T04:00:00Z', content: '<ADDITIONAL_METADATA>\nmeta\n</ADDITIONAL_METADATA>' }),
        JSON.stringify({ step_index: 1, type: 'PLANNER_RESPONSE', created_at: '2026-02-03T04:00:01Z', model: 'gemini-3-pro', content: 'ONLY_ASSISTANT_AG' }),
      ].join('\n') + '\n'
    );
    const aOut = runOk([ANTIGRAVITY, 'transcript', 'current'], {
      env: { ANTIGRAVITY_APP_DATA_DIR: aApp, ANTIGRAVITY_CONVERSATION_ID: aId },
    });
    assert.ok(aOut.stdout.includes('ONLY_ASSISTANT_AG'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// ========== Ticket 04: Transcript NDJSON ==========

function extractTextHeaderIndices(text) {
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^── #(\d+) /);
    if (m) out.push(Number(m[1]));
  }
  return out;
}

test('T04: transcript --json emits valid per-event NDJSON across all three backends matching text order & idx', () => {
  const cases = [
    { name: 'claude-code', script: CLAUDE, fixture: MINIMAL_FIXTURE },
    { name: 'antigravity', script: ANTIGRAVITY, fixture: AG_FIXTURE },
    { name: 'codex', script: CODEX, fixture: CODEX_FIXTURE },
  ];
  for (const c of cases) {
    const textOut = runOk([c.script, 'transcript', c.fixture]).stdout;
    const jsonRes = runOk([c.script, 'transcript', c.fixture, '--json']);
    assert.ok(!jsonRes.stdout.includes('── #'), `${c.name}: no decorative separators`);
    assert.ok(!jsonRes.stdout.includes('hidden'), `${c.name}: no hidden counts`);
    const lines = jsonRes.stdout.trim().split(/\r?\n/).filter(Boolean);
    const records = lines.map((l) => JSON.parse(l));
    assert.deepEqual(
      records.map((r) => r.idx),
      extractTextHeaderIndices(textOut),
      `${c.name}: indices match text view`
    );

    // Empty result -> empty stdout
    const emptyRes = runOk([c.script, 'transcript', c.fixture, '--json', '--only', 'attachment']);
    assert.equal(emptyRes.stdout, '', `${c.name}: empty result has empty stdout`);
  }
});

test('T04: transcript --json respects --only, --sidechain, --no-meta, --no-cmd, --no-tools, --thinking', () => {
  const tmp = makeTmp('session-log-t04-');
  try {
    // Claude fixture with an added sidechain event
    const claudeFile = path.join(tmp, 'with-side.jsonl');
    const base = fs.readFileSync(MINIMAL_FIXTURE, 'utf8').trimEnd();
    const sideLine = JSON.stringify({
      type: 'user',
      isSidechain: true,
      message: { role: 'user', content: 'SUBAGENT_SIDECHAIN_MSG' },
      uuid: '11111111-9999-4000-8000-000000000099',
      sessionId: '11111111-1111-4111-8111-111111111111',
      timestamp: '2026-01-02T03:05:05.000Z',
    });
    fs.writeFileSync(claudeFile, `${base}\n${sideLine}\n`, 'utf8');

    // Default hides sidechain; --sidechain includes it
    const noSide = runOk([CLAUDE, 'transcript', claudeFile, '--json'])
      .stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
    assert.ok(!noSide.some((r) => r.text === 'SUBAGENT_SIDECHAIN_MSG'));
    const withSide = runOk([CLAUDE, 'transcript', claudeFile, '--json', '--sidechain'])
      .stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
    assert.ok(withSide.some((r) => r.text === 'SUBAGENT_SIDECHAIN_MSG' && r.sidechain === true));

    // --no-meta and --no-cmd individually and combined
    const noMeta = runOk([CLAUDE, 'transcript', claudeFile, '--json', '--no-meta'])
      .stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
    assert.ok(!noMeta.some((r) => r.kind === 'user' && r.isMeta));
    assert.ok(noMeta.some((r) => r.kind === 'user' && r.isCommand));

    const noCmd = runOk([CLAUDE, 'transcript', claudeFile, '--json', '--no-cmd'])
      .stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
    assert.ok(noCmd.some((r) => r.kind === 'user' && r.isMeta));
    assert.ok(!noCmd.some((r) => r.kind === 'user' && r.isCommand));

    const noMetaNoCmd = runOk([CLAUDE, 'transcript', claudeFile, '--json', '--no-meta', '--no-cmd'])
      .stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
    assert.ok(!noMetaNoCmd.some((r) => r.kind === 'user' && (r.isMeta || r.isCommand)));

    // --only user
    const onlyUser = runOk([CLAUDE, 'transcript', claudeFile, '--json', '--only', 'user'])
      .stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
    assert.ok(onlyUser.every((r) => r.kind === 'user'));

    // --no-tools hides both tool_use and results, while preserving dialogue text in same assistant event
    const withTools = runOk([CLAUDE, 'transcript', MINIMAL_FIXTURE, '--json'])
      .stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
    const ev1WithTools = withTools.find((r) => r.idx === 1);
    assert.ok(ev1WithTools.blocks.some((b) => b.type === 'tool_use' && b.result && b.result.text.includes('Fixture')));

    const noTools = runOk([CLAUDE, 'transcript', MINIMAL_FIXTURE, '--json', '--no-tools'])
      .stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
    assert.ok(!noTools.some((r) => r.kind === 'tool-result'));
    const ev1NoTools = noTools.find((r) => r.idx === 1);
    assert.ok(ev1NoTools.blocks.some((b) => b.type === 'text' && b.text.includes('README')));
    assert.ok(!ev1NoTools.blocks.some((b) => b.type === 'tool_use'));

    // --thinking on Codex + --no-tools --no-meta
    const codexFiltered = runOk([CODEX, 'transcript', CODEX_FIXTURE, '--json', '--no-meta', '--no-tools', '--thinking'])
      .stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
    assert.ok(!codexFiltered.some((r) => r.kind === 'user' && r.isMeta));
    assert.ok(!codexFiltered.some((r) => r.kind === 'assistant' && r.blocks.some((b) => b.type === 'tool_use')));
    assert.ok(codexFiltered.some((r) => r.kind === 'assistant' && r.blocks.some((b) => b.type === 'thinking')));

    // Main-thread tool_use paired with an isSidechain tool_result must not leak when --sidechain is off
    const sideResultFile = path.join(tmp, 'side-tool-result.jsonl');
    const sideSecret = 'HIDDEN_SIDECHAIN_TOOL_RESULT_SECRET';
    fs.writeFileSync(
      sideResultFile,
      [
        JSON.stringify({
          type: 'user',
          message: { role: 'user', content: 'run tool' },
          uuid: 'sr-1',
          sessionId: '11111111-1111-4111-8111-111111111111',
          timestamp: '2026-01-02T03:00:00.000Z',
        }),
        JSON.stringify({
          type: 'assistant',
          message: {
            id: 'msg_sr',
            model: 'claude-sonnet-5-5',
            role: 'assistant',
            content: [{ type: 'tool_use', id: 'toolu_side_res', name: 'Read', input: { file_path: '/secret.txt' } }],
          },
          uuid: 'sr-2',
          sessionId: '11111111-1111-4111-8111-111111111111',
          timestamp: '2026-01-02T03:00:01.000Z',
        }),
        JSON.stringify({
          type: 'user',
          isSidechain: true,
          message: {
            role: 'user',
            content: [{ type: 'tool_result', tool_use_id: 'toolu_side_res', is_error: true, content: sideSecret }],
          },
          uuid: 'sr-3',
          sessionId: '11111111-1111-4111-8111-111111111111',
          timestamp: '2026-01-02T03:00:02.000Z',
        }),
      ].join('\n') + '\n',
      'utf8'
    );

    const trJsonHidden = runOk([CLAUDE, 'transcript', sideResultFile, '--json']).stdout;
    assert.ok(!trJsonHidden.includes(sideSecret), 'transcript --json must not leak hidden sidechain tool_result');
    const trHiddenAssist = trJsonHidden.trim().split(/\r?\n/).map((l) => JSON.parse(l)).find((r) => r.kind === 'assistant');
    assert.equal(trHiddenAssist.blocks[0].result, null);

    const trTextHidden = runOk([CLAUDE, 'transcript', sideResultFile]).stdout;
    assert.ok(!trTextHidden.includes(sideSecret), 'transcript text must not leak hidden sidechain tool_result');
    assert.ok(trTextHidden.includes('(no result)'));

    const toolsJsonHidden = runOk([CLAUDE, 'tools', sideResultFile, '--json']).stdout;
    assert.ok(!toolsJsonHidden.includes(sideSecret), 'tools --json must not leak hidden sidechain tool_result');
    assert.equal(JSON.parse(toolsJsonHidden.trim()).hasResult, false);

    // With --sidechain, the paired result is visible
    const trJsonShown = runOk([CLAUDE, 'transcript', sideResultFile, '--json', '--sidechain']).stdout;
    assert.ok(trJsonShown.includes(sideSecret), 'transcript --json --sidechain should include sidechain tool_result');
    const toolsJsonShown = runOk([CLAUDE, 'tools', sideResultFile, '--json', '--sidechain']).stdout;
    assert.ok(toolsJsonShown.includes(sideSecret), 'tools --json --sidechain should include sidechain tool_result');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T04: JSON contracts for user/tools/usage/grep (NDJSON) and summary/get (single JSON object)', () => {
  for (const [script, fixture, grepTerm] of [
    [CLAUDE, MINIMAL_FIXTURE, 'README'],
    [ANTIGRAVITY, AG_FIXTURE, 'README'],
    [CODEX, CODEX_FIXTURE, 'package'],
  ]) {
    for (const cmd of ['user', 'tools', 'usage']) {
      const lines = runOk([script, cmd, fixture, '--json']).stdout.trim().split(/\r?\n/).filter(Boolean);
      assert.ok(lines.length > 0);
      for (const l of lines) JSON.parse(l);
    }
    const grepLines = runOk([script, 'grep', fixture, grepTerm, '--json']).stdout.trim().split(/\r?\n/).filter(Boolean);
    assert.ok(grepLines.length > 0);
    for (const l of grepLines) JSON.parse(l);

    const sumObj = JSON.parse(runOk([script, 'summary', fixture, '--json']).stdout);
    assert.equal(typeof sumObj, 'object');
    const getObj = JSON.parse(runOk([script, 'get', fixture, '0']).stdout);
    assert.equal(getObj.idx, 0);
  }
});

// ========== Ticket 05: Single-read export bundle ==========

test('T05: single-read export ignores mid-export append and competing newer candidate; next full export sees append', () => {
  const ctx = setupParallelClaudeProject();
  const prevCwd = process.cwd();
  try {
    // Unset CLAUDE_CODE_SESSION_ID so current resolves via heuristic (initially B is newest)
    withIsolatedHostEnv({ CLAUDE_CONFIG_DIR: ctx.config }, () => {
      process.chdir(ctx.project);

      const outTrimmed = path.join(ctx.tmp, 'out-single-read-trimmed');
      const outFull = path.join(ctx.tmp, 'out-single-read-full');
      const appendMarker = 'MID_EXPORT_APPENDED_MARKER';
      const appendedLines = [
        JSON.stringify({
          type: 'user',
          message: { role: 'user', content: appendMarker },
          uuid: 'bbbb-9901',
          sessionId: ctx.idB,
          timestamp: '2026-01-02T03:09:00.000Z',
        }),
        JSON.stringify({
          type: 'assistant',
          message: {
            id: 'msg_appended',
            model: 'claude-sonnet-5-5',
            role: 'assistant',
            content: [
              { type: 'text', text: `${appendMarker}_REPLY` },
              { type: 'tool_use', id: 'toolu_append', name: 'Read', input: { file_path: '/tmp/appended.txt' } },
            ],
            usage: { input_tokens: 7777, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, output_tokens: 888 },
          },
          uuid: 'bbbb-9902',
          sessionId: ctx.idB,
          timestamp: '2026-01-02T03:09:01.000Z',
        }),
        JSON.stringify({
          type: 'user',
          message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_append', content: 'ok' }] },
          uuid: 'bbbb-9903',
          sessionId: ctx.idB,
          timestamp: '2026-01-02T03:09:02.000Z',
        }),
      ].join('\n');

      // Run export in default trimmed mode; right after read, append to B AND make A newer than B!
      const written1 = runExport(['claude-code', 'current', '--out', outTrimmed], {
        quietStdout: true,
        onAfterLoad: () => {
          fs.appendFileSync(ctx.fileB, `\n${appendedLines}\n`, 'utf8');
          const future = new Date(Date.now() + 60_000);
          fs.utimesSync(ctx.fileA, future, future);
        },
      });
      assert.equal(written1.length, 5);
      const readView = (dir, suffix) => {
        const f = fs.readdirSync(dir).find((n) => n.endsWith(`-${suffix}.md`));
        assert.ok(f, `missing ${suffix} in ${dir}`);
        return fs.readFileSync(path.join(dir, f), 'utf8');
      };

      // Every view must reflect pre-append B (trimmed), NOT the appended records and NOT session A
      for (const v of ['summary', 'transcript', 'user', 'tools', 'usage']) {
        const content = readView(outTrimmed, v);
        assert.ok(!content.includes(appendMarker), `${v} should not contain mid-export append`);
        assert.ok(!content.includes('MARKER_A'), `${v} should not switch to competing newer session A`);
      }
      assert.ok(readView(outTrimmed, 'summary').includes(ctx.idB));
      assert.ok(readView(outTrimmed, 'summary').includes('2 user prompts'));
      assert.ok(!readView(outTrimmed, 'usage').includes('7,777'));
      assert.ok(!readView(outTrimmed, 'tools').includes('/tmp/appended.txt'));

      // Next full export of explicit B sees the appended records
      runOk([EXPORT, 'claude-code', ctx.fileB, '--out', outFull, '--include-current']);
      assert.ok(readView(outFull, 'user').includes(appendMarker));
      assert.ok(readView(outFull, 'transcript').includes(`${appendMarker}_REPLY`));
      assert.ok(readView(outFull, 'tools').includes('/tmp/appended.txt'));
      assert.ok(readView(outFull, 'usage').includes('7,777'));
      assert.ok(readView(outFull, 'summary').includes('4 user prompts'));
    });
  } finally {
    process.chdir(prevCwd);
    fs.rmSync(ctx.tmp, { recursive: true, force: true });
  }
});

test('T05: export stdout lists only written paths; stderr preserves diagnostics on success; source log unchanged', () => {
  const ctx = setupParallelClaudeProject();
  try {
    const beforeSource = fs.readFileSync(ctx.fileA, 'utf8');
    const outDir = path.join(ctx.tmp, 'out-diag');
    const env = { CLAUDE_CONFIG_DIR: ctx.config, CLAUDE_CODE_SESSION_ID: ctx.idA };

    const r = runOk([EXPORT, 'claude-code', 'current', '--out', outDir], { cwd: ctx.project, env });
    const stdoutLines = r.stdout.trim().split(/\r?\n/).filter(Boolean);
    assert.equal(stdoutLines.length, 5);
    for (const p of stdoutLines) {
      assert.ok(path.isAbsolute(p), `stdout line should be absolute path: ${p}`);
      assert.ok(fs.existsSync(p), `written file should exist: ${p}`);
    }
    assert.match(r.stderr, /current → /);
    assert.match(r.stderr, /via env id/);
    assert.match(r.stderr, /current invocation excluded from L10/);

    // --views subset + --include-current
    const rSub = runOk([EXPORT, 'claude-code', 'current', '--out', outDir, '--views', 'user', '--include-current'], {
      cwd: ctx.project,
      env,
    });
    const subLines = rSub.stdout.trim().split(/\r?\n/).filter(Boolean);
    assert.equal(subLines.length, 1);
    assert.ok(subLines[0].endsWith('-user.md'));
    assert.ok(fs.readFileSync(subLines[0], 'utf8').includes('MARKER_A_CURRENT_PROMPT'));
    assert.match(rSub.stderr, /via env id/);
    assert.ok(!/current invocation excluded/.test(rSub.stderr));

    // Source log unchanged
    assert.equal(fs.readFileSync(ctx.fileA, 'utf8'), beforeSource);
  } finally {
    fs.rmSync(ctx.tmp, { recursive: true, force: true });
  }
});

// ========== Ticket 06: Export file identity & isolation ==========

test('T06: full session ID isolates colliding 8-char prefixes (forward & reverse), preserves unselected views & legacy short files', () => {
  const tmp = makeTmp('session-log-t06-collide-');
  try {
    const id1 = '019abcd0-1000-7000-8000-111111111111';
    const id2 = '019abcd0-2000-7000-8000-222222222222';
    const base = fs.readFileSync(CODEX_FIXTURE, 'utf8');
    const log1 = path.join(tmp, 's1.jsonl');
    const log2 = path.join(tmp, 's2.jsonl');
    fs.writeFileSync(log1, base.replaceAll('33333333-3333-4333-8333-333333333333', id1).replaceAll('Check the package version', 'SESSION_ONE_PROMPT'), 'utf8');
    fs.writeFileSync(log2, base.replaceAll('33333333-3333-4333-8333-333333333333', id2).replaceAll('Check the package version', 'SESSION_TWO_PROMPT'), 'utf8');

    // Forward order in --out with pre-existing legacy 8-char file
    const outFwd = path.join(tmp, 'out-fwd');
    fs.mkdirSync(outFwd, { recursive: true });
    const legacyFile = path.join(outFwd, '019abcd0-summary.md');
    fs.writeFileSync(legacyFile, 'LEGACY_SHORT_FILE_CONTENT\n', 'utf8');

    runOk([EXPORT, 'codex', log1, '--out', outFwd]);
    runOk([EXPORT, 'codex', log2, '--out', outFwd]);

    assert.ok(fs.existsSync(path.join(outFwd, `${id1}-summary.md`)));
    assert.ok(fs.existsSync(path.join(outFwd, `${id2}-summary.md`)));
    assert.ok(fs.readFileSync(path.join(outFwd, `${id1}-user.md`), 'utf8').includes('SESSION_ONE_PROMPT'));
    assert.ok(fs.readFileSync(path.join(outFwd, `${id2}-user.md`), 'utf8').includes('SESSION_TWO_PROMPT'));
    assert.equal(fs.readFileSync(legacyFile, 'utf8'), 'LEGACY_SHORT_FILE_CONTENT\n');

    // Partial update (--views user) on id1 only modifies id1-user.md, leaves id1-summary.md, id2-*, and legacy untouched
    const id1SummaryMarker = 'UNSELECTED_VIEW_SENTINEL\n';
    fs.writeFileSync(path.join(outFwd, `${id1}-summary.md`), id1SummaryMarker, 'utf8');
    const id2UserBefore = fs.readFileSync(path.join(outFwd, `${id2}-user.md`), 'utf8');
    runOk([EXPORT, 'codex', log1, '--out', outFwd, '--views', 'user']);
    assert.equal(fs.readFileSync(path.join(outFwd, `${id1}-summary.md`), 'utf8'), id1SummaryMarker);
    assert.equal(fs.readFileSync(path.join(outFwd, `${id2}-user.md`), 'utf8'), id2UserBefore);
    assert.equal(fs.readFileSync(legacyFile, 'utf8'), 'LEGACY_SHORT_FILE_CONTENT\n');

    // Reverse order (id2 then id1) in default project-level session-logs/
    const projDir = path.join(tmp, 'default-proj');
    fs.mkdirSync(projDir, { recursive: true });
    runOk([EXPORT, 'codex', log2, '--views', 'summary'], { cwd: projDir });
    runOk([EXPORT, 'codex', log1, '--views', 'summary'], { cwd: projDir });
    const defaultOut = path.join(projDir, 'session-logs');
    assert.deepEqual(
      fs.readdirSync(defaultOut).sort(),
      [`${id1}-summary.md`, `${id2}-summary.md`]
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T06: logs without session ID use stable normalized path hash (coexist across dirs, stable on append/equiv path, changes on move)', () => {
  const tmp = makeTmp('session-log-t06-noid-');
  try {
    const dirA = path.join(tmp, 'dirA');
    const dirB = path.join(tmp, 'dirB');
    const outDir = path.join(tmp, 'out');
    fs.mkdirSync(dirA, { recursive: true });
    fs.mkdirSync(dirB, { recursive: true });

    const line = (text) =>
      JSON.stringify({
        step_index: 0,
        type: 'USER_INPUT',
        created_at: '2026-02-03T04:00:00Z',
        content: `<USER_REQUEST>\n${text}\n</USER_REQUEST>`,
      }) + '\n';

    const logA = path.join(dirA, 'transcript.jsonl');
    const logB = path.join(dirB, 'transcript.jsonl');
    fs.writeFileSync(logA, line('FROM_DIR_A'), 'utf8');
    fs.writeFileSync(logB, line('FROM_DIR_B'), 'utf8');

    const wA = runOk([EXPORT, 'antigravity', logA, '--out', outDir, '--views', 'user']).stdout.trim();
    const wB = runOk([EXPORT, 'antigravity', logB, '--out', outDir, '--views', 'user']).stdout.trim();
    assert.notEqual(wA, wB, 'same filename in different dirs must have different prefixes');
    assert.ok(fs.readFileSync(wA, 'utf8').includes('FROM_DIR_A'));
    assert.ok(fs.readFileSync(wB, 'utf8').includes('FROM_DIR_B'));

    // Equivalent relative path -> same prefix
    const wARel = runOk([EXPORT, 'antigravity', './dirA/../dirA/transcript.jsonl', '--out', outDir, '--views', 'user'], {
      cwd: tmp,
    }).stdout.trim();
    assert.equal(wARel, wA);

    // Append content to logA -> same prefix
    fs.appendFileSync(logA, line('APPENDED_A'), 'utf8');
    const wAAppended = runOk([EXPORT, 'antigravity', logA, '--out', outDir, '--views', 'user']).stdout.trim();
    assert.equal(wAAppended, wA);
    assert.ok(fs.readFileSync(wAAppended, 'utf8').includes('APPENDED_A'));

    // Move logA -> new prefix
    const movedA = path.join(tmp, 'moved-transcript.jsonl');
    fs.renameSync(logA, movedA);
    const wAMoved = runOk([EXPORT, 'antigravity', movedA, '--out', outDir, '--views', 'user']).stdout.trim();
    assert.notEqual(wAMoved, wA);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T06: ambiguous multiple session IDs reject before writing and leave output dir untouched', () => {
  const tmp = makeTmp('session-log-t06-multi-');
  try {
    const outDir = path.join(tmp, 'out');
    fs.mkdirSync(outDir, { recursive: true });
    const existing = path.join(outDir, 'existing.md');
    fs.writeFileSync(existing, 'KEEP_ME\n', 'utf8');

    const multiLog = path.join(tmp, 'multi.jsonl');
    const base = fs.readFileSync(MINIMAL_FIXTURE, 'utf8').trimEnd();
    const secondIdLine = JSON.stringify({
      type: 'user',
      message: { role: 'user', content: 'from another session' },
      uuid: '99999999-0001-4000-8000-000000000001',
      sessionId: '99999999-9999-4999-8999-999999999999',
      timestamp: '2026-01-02T03:10:00.000Z',
    });
    fs.writeFileSync(multiLog, `${base}\n${secondIdLine}\n`, 'utf8');

    const r = run([EXPORT, 'claude-code', multiLog, '--out', outDir]);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /ambiguous session attribution/i);
    assert.deepEqual(fs.readdirSync(outDir), ['existing.md']);
    assert.equal(fs.readFileSync(existing, 'utf8'), 'KEEP_ME\n');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T06: sanitized session IDs include stable hash suffix to avoid collisions with clean or other unsanitized IDs', () => {
  const tmp = makeTmp('session-log-t06-sanitize-');
  try {
    const outDir = path.join(tmp, 'out');
    const base = fs.readFileSync(MINIMAL_FIXTURE, 'utf8');
    const makeLog = (name, sessionId, prompt) => {
      const p = path.join(tmp, `${name}.jsonl`);
      fs.writeFileSync(
        p,
        base
          .replaceAll('11111111-1111-4111-8111-111111111111', sessionId)
          .replaceAll('Show me how the fixture parser handles tool calls.', prompt),
        'utf8'
      );
      return p;
    };

    const logSpace = makeLog('space', 'team one-abc', 'PROMPT_SPACE');
    const logUnder = makeLog('under', 'team_one-abc', 'PROMPT_UNDER');
    const logSlash = makeLog('slash', 'team/one-abc', 'PROMPT_SLASH');

    const fSpace = runOk([EXPORT, 'claude-code', logSpace, '--out', outDir, '--views', 'user']).stdout.trim();
    const fUnder = runOk([EXPORT, 'claude-code', logUnder, '--out', outDir, '--views', 'user']).stdout.trim();
    const fSlash = runOk([EXPORT, 'claude-code', logSlash, '--out', outDir, '--views', 'user']).stdout.trim();

    assert.equal(new Set([fSpace, fUnder, fSlash]).size, 3, 'all three IDs must map to distinct files');
    assert.equal(path.basename(fUnder), 'team_one-abc-user.md', 'clean ID stays unsuffixed');
    assert.match(path.basename(fSpace), /^team_one-abc-[0-9a-f]{16}-user\.md$/);
    assert.match(path.basename(fSlash), /^team_one-abc-[0-9a-f]{16}-user\.md$/);

    // None overwrote another
    assert.ok(fs.readFileSync(fSpace, 'utf8').includes('PROMPT_SPACE'));
    assert.ok(fs.readFileSync(fUnder, 'utf8').includes('PROMPT_UNDER'));
    assert.ok(fs.readFileSync(fSlash, 'utf8').includes('PROMPT_SLASH'));

    // Repeated export of unsanitized ID is deterministic
    const fSpaceAgain = runOk([EXPORT, 'claude-code', logSpace, '--out', outDir, '--views', 'user']).stdout.trim();
    assert.equal(fSpaceAgain, fSpace);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// ========== Ticket 07: End-to-end walkthrough & CLI help consistency ==========

test('T07: end-to-end parallel A/B with colliding 8-char prefix — current export, explicit B recovery, partial rerun, and CLI help', () => {
  const tmp = makeTmp('session-log-t07-e2e-');
  try {
    const project = path.join(tmp, 'project');
    fs.mkdirSync(project, { recursive: true });
    const realProject = fs.realpathSync.native(project);
    const config = path.join(tmp, 'claude');
    const projDir = path.join(config, 'projects', realProject.replace(/[^A-Za-z0-9]/g, '-'));
    fs.mkdirSync(projDir, { recursive: true });

    const idA = '019abcd0-aaaa-4111-8111-111111111111';
    const idB = '019abcd0-bbbb-4222-8222-222222222222';
    const base = fs.readFileSync(MINIMAL_FIXTURE, 'utf8');
    const fileA = path.join(projDir, `${idA}.jsonl`);
    const fileB = path.join(projDir, `${idB}.jsonl`);
    fs.writeFileSync(
      fileA,
      base
        .replaceAll('11111111-1111-4111-8111-111111111111', idA)
        .replaceAll('Show me how the fixture parser handles tool calls.', 'WALKTHROUGH_A_OLD')
        .replaceAll('Now run the transcript parser.', 'WALKTHROUGH_A_CURRENT'),
      'utf8'
    );
    fs.writeFileSync(
      fileB,
      base
        .replaceAll('11111111-1111-4111-8111-111111111111', idB)
        .replaceAll('Show me how the fixture parser handles tool calls.', 'WALKTHROUGH_B_OLD')
        .replaceAll('Now run the transcript parser.', 'WALKTHROUGH_B_CURRENT'),
      'utf8'
    );

    // B is written more recently than A while env ID points to A
    const now = Date.now();
    fs.utimesSync(fileA, new Date(now - 4000), new Date(now - 4000));
    fs.utimesSync(fileB, new Date(now - 1000), new Date(now - 1000));

    const env = { CLAUDE_CONFIG_DIR: config, CLAUDE_CODE_SESSION_ID: idA };
    const outDir = path.join(tmp, 'session-logs');

    // 1. Current export resolves A, trims A's current turn, writes full-ID files, diagnostics on stderr
    const exA = runOk([EXPORT, 'claude-code', 'current', '--out', outDir], { cwd: realProject, env });
    assert.match(exA.stderr, /via env id/);
    assert.match(exA.stderr, /current invocation excluded from L10/);
    assert.ok(fs.readFileSync(path.join(outDir, `${idA}-user.md`), 'utf8').includes('WALKTHROUGH_A_OLD'));
    assert.ok(!fs.readFileSync(path.join(outDir, `${idA}-user.md`), 'utf8').includes('WALKTHROUGH_A_CURRENT'));

    // 2. Explicit B export (simulating resumed session B with stale env ID A) keeps B's trailing turn and coexists with A
    const exB = runOk([EXPORT, 'claude-code', fileB, '--out', outDir, '--views', 'summary,user'], {
      cwd: realProject,
      env,
    });
    assert.ok(!/current invocation excluded/.test(exB.stderr));
    const bUser = fs.readFileSync(path.join(outDir, `${idB}-user.md`), 'utf8');
    assert.ok(bUser.includes('WALKTHROUGH_B_OLD'));
    assert.ok(bUser.includes('WALKTHROUGH_B_CURRENT'));

    // Recover specific event from B by original #idx
    const bGrep = runOk([CLAUDE, 'grep', fileB, 'WALKTHROUGH_B_CURRENT'], { cwd: realProject, env }).stdout;
    const matchIdx = bGrep.match(/^#(\d+)\s+/);
    assert.ok(matchIdx, `expected #idx in grep output: ${bGrep}`);
    const bIdx = Number(matchIdx[1]);
    assert.equal(bIdx, 8);
    const bGet = JSON.parse(runOk([CLAUDE, 'get', fileB, String(bIdx)], { cwd: realProject, env }).stdout);
    assert.equal(bGet.idx, bIdx);
    assert.equal(bGet.text, 'WALKTHROUGH_B_CURRENT');

    // 3. Partial rerun on A updates only A's selected view, leaving A's other views and B untouched
    fs.writeFileSync(path.join(outDir, `${idA}-summary.md`), 'KEEP_A_SUMMARY\n', 'utf8');
    runOk([EXPORT, 'claude-code', 'current', '--out', outDir, '--views', 'user', '--include-current'], {
      cwd: realProject,
      env,
    });
    assert.ok(fs.readFileSync(path.join(outDir, `${idA}-user.md`), 'utf8').includes('WALKTHROUGH_A_CURRENT'));
    assert.equal(fs.readFileSync(path.join(outDir, `${idA}-summary.md`), 'utf8'), 'KEEP_A_SUMMARY\n');
    assert.equal(fs.readFileSync(path.join(outDir, `${idB}-user.md`), 'utf8'), bUser);

    // 4. Verify CLI --help consistency with SKILL.md
    const claudeHelp = runOk([CLAUDE, '--help']).stdout;
    assert.match(claudeHelp, /--resume\/--continue/);
    assert.match(claudeHelp, /NDJSON per record/);
    assert.match(claudeHelp, /single JSON object/);

    const agHelp = runOk([ANTIGRAVITY, '--help']).stdout;
    assert.match(agHelp, /NDJSON per record/);

    const codexHelp = runOk([CODEX, '--help']).stdout;
    assert.match(codexHelp, /NDJSON per record/);

    const exportHelp = runOk([EXPORT, '--help']).stdout;
    assert.match(exportHelp, /full session ID/);
    assert.match(exportHelp, /hash of the normalized log path/);
    assert.match(exportHelp, /Legacy 8-char short-name files are left untouched/);

    // 5. Unknown host gives supported backends hint
    const badHost = run([EXPORT, 'cursor', fileA, '--out', outDir]);
    assert.notEqual(badHost.status, 0);
    assert.match(badHost.stderr, /claude-code/);
    assert.match(badHost.stderr, /antigravity/);
    assert.match(badHost.stderr, /codex/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T08: unified invocation guide — single query template, spaced skill path across 3 backends, project-cwd current & default export', () => {
  const skillMd = fs.readFileSync(path.join(ROOT, 'skills', 'session-log', 'SKILL.md'), 'utf8');

  // 1. Exactly one generic query command template, plus separate export template
  const queryTemplates = skillMd.match(/node "<skill-dir>\/scripts\/[^"]+" <command> <locator>/g) || [];
  assert.equal(queryTemplates.length, 1, `expected 1 query template, got ${queryTemplates.length}: ${queryTemplates}`);
  assert.match(skillMd, /node "<skill-dir>\/scripts\/<script>" <command> <locator> \[args\] \[options\]/);
  assert.match(skillMd, /node "<skill-dir>\/scripts\/export\.mjs" <backend> <locator>/);

  // Each backend lists script filename, aliases, recognition, locator rules, and extras
  for (const [heading, scriptName] of [
    ['### claude-code', 'claude-code.mjs'],
    ['### antigravity', 'antigravity.mjs'],
    ['### codex', 'codex.mjs'],
  ]) {
    const start = skillMd.indexOf(heading);
    assert.ok(start >= 0, `missing section ${heading}`);
    const nextHeading = skillMd.indexOf('\n### ', start + heading.length);
    const nextH2 = skillMd.indexOf('\n## ', start + heading.length);
    const end = Math.min(
      nextHeading >= 0 ? nextHeading : skillMd.length,
      nextH2 >= 0 ? nextH2 : skillMd.length
    );
    const section = skillMd.slice(start, end);
    assert.ok(section.includes(`- **Script**: \`${scriptName}\``), `${heading} should list bare script filename ${scriptName}`);
    assert.match(section, /- \*\*Aliases\*\*:/);
    assert.match(section, /- \*\*Storage\*\*:/);
    assert.match(section, /- \*\*Recognized by\*\*:/);
    assert.match(section, /- \*\*`current` locator\*\*:/);
    assert.match(section, /- \*\*Extras\*\*:/);
  }

  // 2. Run from a project directory using a skill path containing spaces for all 3 backends
  const tmp = makeTmp('session-log-t08-');
  try {
    const spacedSkillDir = path.join(tmp, 'my skill dir with spaces');
    fs.symlinkSync(path.join(ROOT, 'skills', 'session-log'), spacedSkillDir, 'dir');
    const projectDir = path.join(tmp, 'user project');
    fs.mkdirSync(projectDir, { recursive: true });
    const realProject = fs.realpathSync(projectDir);

    const backends = [
      { script: 'claude-code.mjs', fixture: MINIMAL_FIXTURE, extraExpect: /session|entries|turns|tools|tokens/i },
      { script: 'antigravity.mjs', fixture: AG_FIXTURE, extraExpect: /session|entries|turns|tools|tokens/i },
      { script: 'codex.mjs', fixture: CODEX_FIXTURE, extraExpect: /session|entries|turns|tools|tokens/i },
    ];
    for (const { script, fixture, extraExpect } of backends) {
      const scriptPath = path.join(spacedSkillDir, 'scripts', script);
      assert.ok(scriptPath.includes(' '), 'test skill path must contain spaces');
      const help = runOk([scriptPath, '--help'], { cwd: realProject }).stdout;
      assert.match(help, /summary\s+session overview:/);
      const sumText = runOk([scriptPath, 'summary', fixture], { cwd: realProject }).stdout;
      assert.match(sumText, extraExpect);
      const sumJson = JSON.parse(runOk([scriptPath, 'summary', fixture, '--json'], { cwd: realProject }).stdout);
      assert.ok(sumJson.file && sumJson.session && sumJson.conversation && sumJson.usageByModel,
        `${script} summary --json should match CLI help overview fields`);
    }

    // 3. Verify current lookup resolves from project cwd and default export writes to <project>/session-logs/
    const claudeCfg = path.join(tmp, 'claude-cfg');
    const munged = realProject.replace(/[^A-Za-z0-9]/g, '-');
    const projStore = path.join(claudeCfg, 'projects', munged);
    fs.mkdirSync(projStore, { recursive: true });
    const sid = 't08-project-cwd-session-0001';
    const currentFile = path.join(projStore, `${sid}.jsonl`);
    fs.writeFileSync(currentFile, [
      JSON.stringify({ type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:00Z', message: { role: 'user', content: 'Project prompt 1' } }),
      JSON.stringify({ type: 'assistant', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:01Z', message: { id: 'm1', model: 'claude-opus-4-6', content: [{ type: 'text', text: 'Reply 1' }] } }),
      JSON.stringify({ type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:01:00Z', message: { role: 'user', content: 'Current turn prompt' } }),
    ].join('\n') + '\n', 'utf8');

    const env = { CLAUDE_CONFIG_DIR: claudeCfg, CLAUDE_CODE_SESSION_ID: sid };
    const spacedClaude = path.join(spacedSkillDir, 'scripts', 'claude-code.mjs');
    const spacedExport = path.join(spacedSkillDir, 'scripts', 'export.mjs');

    const curUser = runOk([spacedClaude, 'user', 'current'], { cwd: realProject, env });
    assert.match(curUser.stderr, /via env id/);
    assert.ok(curUser.stdout.includes('Project prompt 1'));
    assert.ok(!curUser.stdout.includes('Current turn prompt'));

    // Default export without --out lands in <project>/session-logs/
    const exp = runOk([spacedExport, 'claude-code', 'current', '--views', 'summary,user'], { cwd: realProject, env });
    const written = exp.stdout.trim().split(/\r?\n/);
    const expectedDir = path.join(realProject, 'session-logs');
    assert.equal(written.length, 2);
    for (const p of written) {
      assert.equal(path.dirname(fs.realpathSync(p)), fs.realpathSync(expectedDir));
    }
    assert.ok(fs.existsSync(path.join(expectedDir, `${sid}-summary.md`)));
    assert.ok(fs.existsSync(path.join(expectedDir, `${sid}-user.md`)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T09: Claude Code prompt classification — strings, mixed blocks, command wrappers, harness injections, view consistency, and slash-command turn boundary', () => {
  const tmp = makeTmp('session-log-t09-');
  try {
    const project = path.join(tmp, 'proj');
    fs.mkdirSync(project, { recursive: true });
    const realProject = fs.realpathSync(project);
    const claudeCfg = path.join(tmp, 'claude');
    const munged = realProject.replace(/[^A-Za-z0-9]/g, '-');
    const projDir = path.join(claudeCfg, 'projects', munged);
    fs.mkdirSync(projDir, { recursive: true });

    const sid = 't09-prompt-classification-0001';
    const file = path.join(projDir, `${sid}.jsonl`);

    // Distinguishing evidence:
    // - Harness command wrappers: closed XML-like tags from the command/local-command/bash
    //   set occupying the entire text block (optional whitespace only).
    // - Harness injections: isMeta=true OR standalone closed <system-reminder> block(s).
    // - Real prompts: HTML/XML, unclosed tags, or text quoting command/reminder tags with
    //   surrounding prose.
    // - Indistinguishable boundary: a human sending literally "<command-name>/help</command-name>"
    //   with no surrounding prose has the same JSONL shape as a harness command record.
    const realPrompts = [
      '<div>Why is this hidden?</div>',
      '<xml/> Is this valid?',
      'Why does <command-name>/help</command-name> appear in logs?',
      '<command-name>/help</command-name> — why does Claude log this?',
      '<command-name> is an unclosed tag in my question',
      'Why did <system-reminder>hook</system-reminder> trigger here?',
      'Mixed block real follow-up prompt',
      '<div>Mixed block prompt beside reminder</div>',
    ];
    const sidechainPrompt = 'Sidechain subagent prompt';

    const lines = [
      // #0: HTML string prompt
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:00Z', message: { role: 'user', content: realPrompts[0] } },
      // #1: assistant with tool_use
      { type: 'assistant', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:01Z', message: { id: 'm1', model: 'claude-opus-4-6', content: [{ type: 'tool_use', id: 'tu1', name: 'Read', input: { file_path: 'a.txt' } }] } },
      // #2 tool-result, #3 harness injection (<system-reminder> without isMeta), #4 real text in mixed content block
      {
        type: 'user',
        sessionId: sid,
        cwd: realProject,
        timestamp: '2026-04-01T10:00:02Z',
        message: {
          role: 'user',
          content: [
            { type: 'tool_result', tool_use_id: 'tu1', content: 'file body' },
            { type: 'text', text: '<system-reminder>Hook output attached to tool_result</system-reminder>' },
            { type: 'text', text: realPrompts[6] },
          ],
        },
      },
      // #5: XML string prompt
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:03Z', message: { role: 'user', content: realPrompts[1] } },
      // #6: command-message + command-name + command-args wrapper (string)
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:04Z', message: { role: 'user', content: '<command-message>commit</command-message>\n<command-name>/commit</command-name>\n<command-args>-m "test"</command-args>' } },
      // #7: local-command-caveat wrapper (without isMeta)
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:05Z', message: { role: 'user', content: '<local-command-caveat>Caveat: local command output below</local-command-caveat>' } },
      // #8: local-command-stderr wrapper (array text block)
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:06Z', message: { role: 'user', content: [{ type: 'text', text: '<local-command-stderr>unknown command</local-command-stderr>' }] } },
      // #9: bash-input wrapper
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:07Z', message: { role: 'user', content: '<bash-input>git status</bash-input>' } },
      // #10: bash-stdout + bash-stderr wrapper
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:08Z', message: { role: 'user', content: '<bash-stdout>On branch main\n</bash-stdout><bash-stderr></bash-stderr>' } },
      // #11: isMeta=true harness injection (string)
      { type: 'user', isMeta: true, sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:09Z', message: { role: 'user', content: 'Injected skill body' } },
      // #12: real prompt quoting command tag mid-sentence
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:10Z', message: { role: 'user', content: realPrompts[2] } },
      // #13: real prompt starting with closed command tag + prose (previously misclassified!)
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:11Z', message: { role: 'user', content: realPrompts[3] } },
      // #14: real prompt starting with unclosed command tag (previously misclassified!)
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:12Z', message: { role: 'user', content: realPrompts[4] } },
      // #15: real prompt quoting <system-reminder>
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:13Z', message: { role: 'user', content: realPrompts[5] } },
      // #16 reminder + #17 real prompt in mixed array content
      {
        type: 'user',
        sessionId: sid,
        cwd: realProject,
        timestamp: '2026-04-01T10:00:14Z',
        message: {
          role: 'user',
          content: [
            { type: 'text', text: '<system-reminder>Context reminder</system-reminder>' },
            { type: 'text', text: realPrompts[7] },
          ],
        },
      },
      // #18: sidechain user prompt (hidden by default, shown with --sidechain)
      { type: 'user', isSidechain: true, sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:15Z', message: { role: 'user', content: sidechainPrompt } },
      // --- Current Turn opened by slash command ---
      // #19 (L17): slash command opens Current Turn
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:01:00Z', message: { role: 'user', content: '<command-message>session-log</command-message>\n<command-name>/session-log</command-name>\n<command-args>user current</command-args>' } },
      // #20 (L18): accompanying isMeta skill injection must NOT open a separate turn
      { type: 'user', isMeta: true, sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:01:01Z', message: { role: 'user', content: 'Base directory for this skill: /tmp/skill\n# session-log' } },
      // #21 (L19): accompanying standalone <system-reminder> (no isMeta) must NOT open a separate turn
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:01:02Z', message: { role: 'user', content: '<system-reminder>Current turn runtime reminder</system-reminder>' } },
      // #22 (L20): accompanying local-command-stdout must NOT open a separate turn
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:01:03Z', message: { role: 'user', content: '<local-command-stdout>ok</local-command-stdout>' } },
    ];
    fs.writeFileSync(file, lines.map((o) => JSON.stringify(o)).join('\n') + '\n', 'utf8');

    const env = { CLAUDE_CONFIG_DIR: claudeCfg, CLAUDE_CODE_SESSION_ID: sid };

    // 1. Default trimmed current view: cut starts at L17 (the slash command, NOT L18/L19/L20)
    const curUserRes = runOk([CLAUDE, 'user', 'current', '--json'], { cwd: realProject, env });
    assert.match(curUserRes.stderr, /current invocation excluded from L17/);
    const curUsers = curUserRes.stdout.trim().split('\n').map(JSON.parse);
    assert.deepEqual(curUsers.map((e) => e.text), [
      realPrompts[0],
      realPrompts[6],
      realPrompts[1],
      realPrompts[2],
      realPrompts[3],
      realPrompts[4],
      realPrompts[5],
      realPrompts[7],
    ]);
    const expectedIdx = [0, 4, 5, 12, 13, 14, 15, 17];
    assert.deepEqual(curUsers.map((e) => e.idx), expectedIdx);

    // Every retained user event can be retrieved by its original #idx
    for (const u of curUsers) {
      const got = JSON.parse(runOk([CLAUDE, 'get', 'current', String(u.idx)], { cwd: realProject, env }).stdout);
      assert.equal(got.idx, u.idx);
      assert.equal(got.text, u.text);
    }

    // 2. Consistency across summary, user (text / --full / --json), and export under same trim & visibility
    const checkConsistency = (extraFlags, exportExtraFlags, expectedCount) => {
      const sumJson = JSON.parse(runOk([CLAUDE, 'summary', 'current', '--json', ...extraFlags], { cwd: realProject, env }).stdout);
      const sumText = runOk([CLAUDE, 'summary', 'current', ...extraFlags], { cwd: realProject, env }).stdout;
      const userTextLines = runOk([CLAUDE, 'user', 'current', ...extraFlags], { cwd: realProject, env }).stdout.trim().split('\n').filter(Boolean);
      const userFullHeaders = runOk([CLAUDE, 'user', 'current', '--full', ...extraFlags], { cwd: realProject, env }).stdout.match(/^── #\d+ user/gm) || [];
      const userJsonLines = runOk([CLAUDE, 'user', 'current', '--json', ...extraFlags], { cwd: realProject, env }).stdout.trim().split('\n').filter(Boolean);

      assert.equal(sumJson.conversation.userPrompts, expectedCount);
      assert.ok(sumText.includes(`${expectedCount} user prompts`), `summary text should report ${expectedCount} user prompts`);
      assert.equal(userTextLines.length, expectedCount);
      assert.equal(userFullHeaders.length, expectedCount);
      assert.equal(userJsonLines.length, expectedCount);

      if (exportExtraFlags) {
        const outDir = path.join(tmp, `export-${extraFlags.join('_') || 'default'}`);
        runOk([EXPORT, 'claude-code', 'current', '--out', outDir, '--views', 'summary,user', ...exportExtraFlags], { cwd: realProject, env });
        const expSummary = fs.readFileSync(path.join(outDir, `${sid}-summary.md`), 'utf8');
        const expUserLines = fs.readFileSync(path.join(outDir, `${sid}-user.md`), 'utf8').trim().split('\n').filter(Boolean);
        assert.ok(expSummary.includes(`${expectedCount} user prompts`));
        assert.equal(expUserLines.length, expectedCount);
      }
    };

    checkConsistency([], [], 8);
    checkConsistency(['--include-current'], ['--include-current'], 8);
    checkConsistency(['--sidechain'], null, 9);
    checkConsistency(['--sidechain', '--include-current'], null, 9);

    // 3. With --include-current, transcript shows the slash command and accompanying injections while user still filters both
    const fullTranscript = runOk([CLAUDE, 'transcript', 'current', '--include-current', '--json'], { cwd: realProject, env })
      .stdout.trim().split('\n').map(JSON.parse);
    const cmdEv = fullTranscript.find((e) => e.idx === 19);
    const metaSkillEv = fullTranscript.find((e) => e.idx === 20);
    const metaReminderEv = fullTranscript.find((e) => e.idx === 21);
    const cmdOutEv = fullTranscript.find((e) => e.idx === 22);
    assert.ok(cmdEv && cmdEv.isCommand && !cmdEv.isMeta, 'slash command should be visible in transcript as [cmd]');
    assert.ok(metaSkillEv && metaSkillEv.isMeta, 'isMeta skill body should be visible in transcript as [meta]');
    assert.ok(metaReminderEv && metaReminderEv.isMeta, 'standalone <system-reminder> should be visible in transcript as [meta]');
    assert.ok(cmdOutEv && cmdOutEv.isCommand, 'local-command-stdout should be visible in transcript as [cmd]');

    const fullUserText = runOk([CLAUDE, 'user', 'current', '--include-current', '--full'], { cwd: realProject, env }).stdout;
    assert.doesNotMatch(fullUserText, /\/session-log|Base directory for this skill|Current turn runtime reminder|local-command-stdout|bash-input|bash-stdout|local-command-caveat|local-command-stderr|Injected skill body/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T10: portable context recovery — shell-agnostic guide, head/tail/count parity, stderr excluded from counts, get by original #idx, source unchanged', () => {
  const skillMd = fs.readFileSync(path.join(ROOT, 'skills', 'session-log', 'SKILL.md'), 'utf8');
  const importSection = skillMd.slice(skillMd.indexOf('## Import Flow'));
  assert.match(importSection, /no Unix-only tools required/i);
  assert.match(importSection, /head -n/);
  assert.match(importSection, /tail -n/);
  assert.match(importSection, /wc -l/);
  assert.match(importSection, /Select-Object -First/);
  assert.match(importSection, /Select-Object -Last/);
  assert.match(importSection, /Measure-Object -Line/);
  assert.match(importSection, /get <locator> <idx>/);

  const tmp = makeTmp('session-log-t10-');
  try {
    const project = path.join(tmp, 'proj');
    fs.mkdirSync(project, { recursive: true });
    const realProject = fs.realpathSync(project);
    const claudeCfg = path.join(tmp, 'claude');
    const munged = realProject.replace(/[^A-Za-z0-9]/g, '-');
    const projDir = path.join(claudeCfg, 'projects', munged);
    fs.mkdirSync(projDir, { recursive: true });

    const sid = 't10-portable-recovery-0001';
    const file = path.join(projDir, `${sid}.jsonl`);
    const fixtureLines = [
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:00Z', message: { role: 'user', content: 'Turn 1 question' } },
      { type: 'assistant', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:00:01Z', message: { id: 'm1', model: 'claude-opus-4-6', content: [{ type: 'text', text: 'Turn 1 answer' }] } },
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:01:00Z', message: { role: 'user', content: 'Turn 2 question' } },
      { type: 'assistant', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:01:01Z', message: { id: 'm2', model: 'claude-opus-4-6', content: [{ type: 'text', text: 'Turn 2 answer' }] } },
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:02:00Z', message: { role: 'user', content: 'Turn 3 question' } },
      { type: 'assistant', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:02:01Z', message: { id: 'm3', model: 'claude-opus-4-6', content: [{ type: 'text', text: 'Turn 3 answer' }] } },
      // Trailing current turn (trimmed when reading via current, emitting diagnostics on stderr)
      { type: 'user', sessionId: sid, cwd: realProject, timestamp: '2026-04-01T10:03:00Z', message: { role: 'user', content: 'Current turn excluded' } },
    ];
    const sourceBefore = fixtureLines.map((o) => JSON.stringify(o)).join('\n') + '\n';
    fs.writeFileSync(file, sourceBefore, 'utf8');

    const env = {
      ...process.env,
      TZ: 'UTC',
      HOME: ISOLATED_HOME,
      USERPROFILE: ISOLATED_HOME,
      CLAUDE_CONFIG_DIR: claudeCfg,
      CLAUDE_CODE_SESSION_ID: sid,
    };
    for (const k of HOST_ENV_KEYS) {
      if (k !== 'CLAUDE_CONFIG_DIR' && k !== 'CLAUDE_CODE_SESSION_ID') delete env[k];
    }

    const q = (s) => `'${s.replace(/'/g, `'\\''`)}'`;
    const runShell = (bin, args) => {
      const r = spawnSync(bin, args, { cwd: realProject, env, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
      if (r.error) throw r.error;
      assert.equal(r.status, 0, `${bin} failed (${r.status})\nstderr:\n${r.stderr}\nstdout:\n${r.stdout}`);
      return r;
    };

    // Baseline direct NDJSON output + verify stderr diagnostics are present
    const direct = runOk([CLAUDE, 'transcript', 'current', '--json'], { cwd: realProject, env: { CLAUDE_CONFIG_DIR: claudeCfg, CLAUDE_CODE_SESSION_ID: sid } });
    assert.match(direct.stderr, /via env id/);
    assert.match(direct.stderr, /current invocation excluded from L7/);
    const directRecords = direct.stdout.trim().split(/\r?\n/).map(JSON.parse);
    assert.equal(directRecords.length, 6);
    const expectedFirstIdx = [0, 1];
    const expectedLastIdx = [4, 5];

    // 1. POSIX Shell walkthrough (head -n 2, tail -n 2, wc -l)
    if (process.platform !== 'win32') {
      const baseCmd = `${q(process.execPath)} ${q(CLAUDE)} transcript current --json`;
      const headRes = runShell('/bin/sh', ['-c', `${baseCmd} | head -n 2`]);
      const tailRes = runShell('/bin/sh', ['-c', `${baseCmd} | tail -n 2`]);
      const countRes = runShell('/bin/sh', ['-c', `${baseCmd} | wc -l`]);

      const headRecs = headRes.stdout.trim().split(/\r?\n/).map(JSON.parse);
      const tailRecs = tailRes.stdout.trim().split(/\r?\n/).map(JSON.parse);
      const lineCount = Number(countRes.stdout.trim());

      assert.deepEqual(headRecs.map((r) => r.idx), expectedFirstIdx);
      assert.deepEqual(tailRecs.map((r) => r.idx), expectedLastIdx);
      assert.equal(lineCount, 6, 'stderr diagnostics must not enter wc -l count');
      assert.match(countRes.stderr, /current invocation excluded/);
    }

    // 2. PowerShell walkthrough when pwsh or powershell is available on the host
    const psBin = ['pwsh', 'powershell'].find((bin) => {
      const probe = spawnSync(bin, ['-NoProfile', '-Command', '$PSVersionTable.PSVersion.Major'], { encoding: 'utf8' });
      return !probe.error && probe.status === 0;
    });
    if (psBin) {
      const psEsc = (s) => `'${s.replace(/'/g, "''")}'`;
      const psBase = `& ${psEsc(process.execPath)} ${psEsc(CLAUDE)} transcript current --json`;
      const psHead = runShell(psBin, ['-NoProfile', '-Command', `${psBase} | Select-Object -First 2`]);
      const psTail = runShell(psBin, ['-NoProfile', '-Command', `${psBase} | Select-Object -Last 2`]);
      const psCount = runShell(psBin, ['-NoProfile', '-Command', `(${psBase} | Measure-Object -Line).Lines`]);

      const headRecs = psHead.stdout.trim().split(/\r?\n/).map(JSON.parse);
      const tailRecs = psTail.stdout.trim().split(/\r?\n/).map(JSON.parse);
      const lineCount = Number(psCount.stdout.trim());

      assert.deepEqual(headRecs.map((r) => r.idx), expectedFirstIdx);
      assert.deepEqual(tailRecs.map((r) => r.idx), expectedLastIdx);
      assert.equal(lineCount, 6, 'stderr diagnostics must not enter Measure-Object -Line count');
    } else {
      // Cross-check identical stdout-only line slicing & counting semantics without Unix tools
      const stdoutLines = direct.stdout.split(/\r?\n/).filter(Boolean);
      assert.deepEqual(stdoutLines.slice(0, 2).map((l) => JSON.parse(l).idx), expectedFirstIdx);
      assert.deepEqual(stdoutLines.slice(-2).map((l) => JSON.parse(l).idx), expectedLastIdx);
      assert.equal(stdoutLines.length, 6);
    }

    // 3. Recover full entry by original event #idx from sliced records without loading full log
    const pickedIdx = expectedLastIdx[0]; // #4: Turn 3 question
    const got = JSON.parse(runOk([CLAUDE, 'get', 'current', String(pickedIdx)], { cwd: realProject, env: { CLAUDE_CONFIG_DIR: claudeCfg, CLAUDE_CODE_SESSION_ID: sid } }).stdout);
    assert.equal(got.idx, pickedIdx);
    assert.equal(got.text, 'Turn 3 question');

    // 4. Source log remains byte-identical
    assert.equal(fs.readFileSync(file, 'utf8'), sourceBefore);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
