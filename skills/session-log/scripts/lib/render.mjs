// render.mjs — unified seven-command text & JSON rendering for session-log backends.
// Zero dependencies, Node >= 18.

import {
  die,
  trunc,
  oneLine,
  fmtTs,
  fmtDate,
  fmtDur,
  fmtBytes,
  fmtTok,
  num,
  toolBrief,
} from './format.mjs';

// Pair each assistant tool_use block with its tool-result event.
export function pairTools(events) {
  const map = new Map();
  for (const ev of events) {
    if (ev.kind === 'assistant') {
      for (const b of ev.blocks)
        if (b.type === 'tool_use') map.set(b.id, { call: ev, block: b });
    } else if (ev.kind === 'tool-result' && map.has(ev.toolUseId)) {
      const p = map.get(ev.toolUseId);
      p.result = ev;
    }
  }
  return map;
}

export function header(ev, extra = '') {
  const tags = [ev.sidechain && 'side', ev.isMeta && 'meta', ev.isCommand && 'cmd']
    .filter(Boolean)
    .join(',');
  const label =
    ev.kind === 'assistant' ? `assistant ${ev.model || ''}`.trim() : ev.kind;
  const t = tags ? ` [${tags}]` : '';
  const x = extra ? ` · ${extra}` : '';
  return `── #${ev.idx} ${label}${t} · ${fmtTs(ev.ts)}${x} `.padEnd(72, '─');
}

export function visible(ev, opts) {
  if (!opts.sidechain && ev.sidechain) return false;
  return true;
}

function isUserPrompt(ev) {
  return ev.kind === 'user' && !ev.isCommand && !ev.isMeta;
}

export function sumUsage(list) {
  const t = { msgs: 0, input: 0, cacheRead: 0, cacheCreate: 0, output: 0 };
  for (const g of list) {
    const u = g.usage;
    if (!u) continue;
    t.msgs++;
    t.input += u.input_tokens || 0;
    t.cacheRead += u.cache_read_input_tokens || 0;
    t.cacheCreate += u.cache_creation_input_tokens || 0;
    t.output += u.output_tokens || 0;
  }
  return t;
}

function roleKey(ev) {
  if (ev.kind === 'user' || ev.kind === 'tool-result' || ev.kind === 'assistant') {
    // tool-result prints attached to its assistant call, so route it there
    return ev.kind === 'tool-result' ? 'assistant' : ev.kind;
  }
  return ev.kind;
}

function makeWriter() {
  const out = [];
  const err = [];
  return {
    log: (s = '') => out.push(String(s)),
    warn: (s = '') => err.push(String(s)),
    result: () => ({
      out: out.length ? out.join('\n') + '\n' : '',
      err: err.length ? err.join('\n') + '\n' : '',
    }),
  };
}

function flushResult(res) {
  if (res.out) process.stdout.write(res.out);
  if (res.err) process.stderr.write(res.err);
}

function printEvent(ev, opts, tools, log) {
  const ml = opts.maxLen ?? 240;
  if (ev.kind === 'user') {
    log(header(ev));
    log(ev.text);
    log();
  } else if (ev.kind === 'assistant') {
    const lineRef = ev.lineLast != null ? `L${ev.line}-${ev.lineLast}` : `L${ev.line}`;
    log(header(ev, lineRef));
    for (const b of ev.blocks) {
      if (b.type === 'text' && b.text) log(b.text);
      else if (b.type === 'thinking' && opts.thinking)
        log(`  [thinking] ${trunc(oneLine(b.thinking), ml)}`);
      else if (b.type === 'tool_use' && !opts.noTools) {
        log(`  → ${b.name}  ${trunc(oneLine(toolBrief(b.input)), ml)}`);
        const p = tools.get(b.id);
        const r = p?.result && visible(p.result, opts) ? p.result : null;
        if (r) {
          if (r.isError) log(`  ← ERROR ${trunc(oneLine(r.text.replace(/^<tool_use_error>\s*/, '')), ml)}`);
          else if (r.text) log(`  ← ${fmtBytes(Buffer.byteLength(r.text))}`);
        } else if (!opts.noTools) log('  ← (no result)');
      }
    }
    log();
  } else if (ev.kind === 'attachment') {
    log(header(ev, `${ev.sub}${ev.name ? ` · ${ev.name}` : ''}${ev.body ? ` · ${fmtBytes(Buffer.byteLength(ev.body))} body` : ''}`));
    log();
  } else if (ev.kind === 'compact-summary') {
    log(header(ev, ev.leafUuid ? `continues ${String(ev.leafUuid).slice(0, 8)}` : ''));
    log(trunc(oneLine(ev.text), ml));
    log();
  }
}

export function renderSummary(view, file, opts, extractSummaryMeta) {
  const w = makeWriter();
  const { raw, entries, all, rawLineCount, events } = view;
  const meta = extractSummaryMeta({ raw, entries, all, events, file });

  const parseErrors = all.filter((e) => e.parseError).length;
  const typeCounts = meta.entryTypes || {};
  const first = meta.start || null;
  const last = meta.end || null;
  const sessionIds = meta.sessionIds || [];
  const versions = meta.versions || [];
  const branches = meta.gitBranches || [];
  const cwds = meta.cwds || [];
  const title = meta.aiTitle || null;
  const compactSummaries = meta.compactSummaries || 0;
  const leaves = meta.continuesFrom || [];
  const forkedFromId = meta.forkedFromId || null;

  const shown = events.filter((ev) => visible(ev, opts));
  const prompts = shown.filter(isUserPrompt);
  const cmds = shown.filter((e) => e.kind === 'user' && (e.isCommand || e.isMeta));
  const assistants = shown.filter((e) => e.kind === 'assistant');
  const sideHidden = events.filter((e) => e.sidechain).length;

  const toolPairs = [...pairTools(events).values()];
  const toolHist = {};
  let toolErrors = 0;
  for (const p of toolPairs) {
    toolHist[p.block.name] = (toolHist[p.block.name] || 0) + 1;
    if (p.result?.isError) toolErrors++;
  }
  const attachHist = {};
  for (const ev of shown)
    if (ev.kind === 'attachment') attachHist[ev.sub] = (attachHist[ev.sub] || 0) + 1;

  const byModel = {};
  for (const g of assistants) {
    const m = g.model || '?';
    byModel[m] = byModel[m] || { msgs: 0, input: 0, cacheRead: 0, cacheCreate: 0, output: 0 };
    const u = g.usage;
    byModel[m].msgs++;
    if (u) {
      byModel[m].input += u.input_tokens || 0;
      byModel[m].cacheRead += u.cache_read_input_tokens || 0;
      byModel[m].cacheCreate += u.cache_creation_input_tokens || 0;
      byModel[m].output += u.output_tokens || 0;
    }
  }

  const sessionObj = {
    sessionIds,
    versions,
    gitBranches: branches,
    cwds,
    aiTitle: title,
    compactSummaries,
    continuesFrom: leaves,
    start: first,
    end: last,
    durationMs: first && last ? new Date(last) - new Date(first) : null,
  };
  if (forkedFromId) sessionObj.forkedFromId = forkedFromId;

  const out = {
    file: { path: file, bytes: Buffer.byteLength(raw), lines: rawLineCount, parseErrors },
    session: sessionObj,
    entryTypes: typeCounts,
    conversation: {
      userPrompts: prompts.length,
      commandOrMeta: cmds.length,
      assistantMessages: assistants.length,
      sidechainEventsHidden: sideHidden,
      toolCalls: toolPairs.length,
      toolErrors,
      toolHistogram: toolHist,
      attachments: attachHist,
    },
    usageByModel: byModel,
  };

  if (opts.json) {
    w.log(JSON.stringify(out));
    return w.result();
  }

  const kv = (k, v) => w.log(`${k.padEnd(8)}${v}`);
  const { bytes, lines } = out.file;
  kv('file', `${file} (${fmtBytes(bytes)}, ${lines} lines${parseErrors ? `, ${parseErrors} parse errors` : ''})`);
  kv('session', sessionIds.join(', ') || '?');
  if (forkedFromId) kv('forked', forkedFromId);
  if (versions.length) kv('version', versions.join(', '));
  if (branches.length) kv('branch', branches.join(', '));
  if (title) kv('title', title);
  if (cwds.length) kv('cwd', cwds.join(' | '));
  kv('time', `${fmtDate(first)} → ${fmtDate(last)} (${fmtDur(first && last ? new Date(last) - new Date(first) : NaN)})`);
  kv('entries', Object.entries(typeCounts).sort((a, b) => b[1] - a[1]).map(([t, c]) => `${t} ${c}`).join(' · '));
  if (compactSummaries)
    kv('compact', `${compactSummaries} summar${compactSummaries > 1 ? 'ies' : 'y'}${leaves.length ? ` · continues ${leaves.map((l) => String(l).slice(0, 8)).join(', ')}` : ''}`);
  const c = out.conversation;
  kv('turns', `${c.userPrompts} user prompts${c.commandOrMeta ? ` (+${c.commandOrMeta} command/meta)` : ''} · ${c.assistantMessages} assistant messages${sideHidden ? ` · ${sideHidden} sidechain events hidden` : ''}`);
  kv('tools', `${c.toolCalls} calls${c.toolErrors ? `, ${c.toolErrors} errors` : ''}` + (Object.keys(toolHist).length ? ' · ' + Object.entries(toolHist).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(' · ') : ''));
  if (Object.keys(attachHist).length)
    kv('attach', Object.entries(attachHist).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(' · '));
  for (const [m, u] of Object.entries(byModel)) {
    kv('tokens', `${m}: ${u.msgs} msgs · in ${fmtTok(u.input)} · cache-read ${fmtTok(u.cacheRead)} · cache-create ${fmtTok(u.cacheCreate)} · out ${fmtTok(u.output)}`);
  }
  return w.result();
}

export function cmdSummary(view, file, opts, extractSummaryMeta) {
  flushResult(renderSummary(view, file, opts, extractSummaryMeta));
}

function formatEventJson(ev, opts, tools) {
  if (ev.kind === 'parse-error') {
    return {
      idx: ev.idx,
      kind: ev.kind,
      line: ev.line,
      ts: ev.ts,
      sidechain: !!ev.sidechain,
      error: ev.error,
    };
  }
  if (ev.kind === 'user') {
    const obj = {
      idx: ev.idx,
      kind: ev.kind,
      line: ev.line,
      ts: ev.ts,
      sidechain: !!ev.sidechain,
      isMeta: !!ev.isMeta,
      isCommand: !!ev.isCommand,
      text: ev.text,
    };
    if (ev.uuid !== undefined) obj.uuid = ev.uuid;
    return obj;
  }
  if (ev.kind === 'assistant') {
    const blocks = [];
    for (const b of ev.blocks) {
      if (b.type === 'text' && b.text) {
        blocks.push({ type: 'text', text: b.text });
      } else if (b.type === 'thinking' && opts.thinking) {
        blocks.push({ type: 'thinking', thinking: b.thinking });
      } else if (b.type === 'tool_use' && !opts.noTools) {
        const p = tools.get(b.id);
        const r = p?.result && visible(p.result, opts) ? p.result : null;
        blocks.push({
          type: 'tool_use',
          id: b.id,
          name: b.name,
          input: b.input,
          result: r
            ? {
                idx: r.idx,
                line: r.line,
                ts: r.ts,
                isError: !!r.isError,
                text: r.text,
                bytes: Buffer.byteLength(r.text || ''),
              }
            : null,
        });
      }
    }
    const obj = {
      idx: ev.idx,
      kind: ev.kind,
      line: ev.line,
      ts: ev.ts,
      sidechain: !!ev.sidechain,
      model: ev.model ?? null,
      blocks,
    };
    if (ev.lineLast != null) obj.lineLast = ev.lineLast;
    if (ev.uuid !== undefined) obj.uuid = ev.uuid;
    return obj;
  }
  if (ev.kind === 'attachment') {
    const obj = {
      idx: ev.idx,
      kind: ev.kind,
      line: ev.line,
      ts: ev.ts,
      sidechain: !!ev.sidechain,
      sub: ev.sub,
      name: ev.name,
      body: ev.body,
    };
    if (ev.uuid !== undefined) obj.uuid = ev.uuid;
    return obj;
  }
  if (ev.kind === 'compact-summary') {
    const obj = {
      idx: ev.idx,
      kind: ev.kind,
      line: ev.line,
      ts: ev.ts,
      sidechain: !!ev.sidechain,
      leafUuid: ev.leafUuid ?? null,
      text: ev.text,
    };
    if (ev.uuid !== undefined) obj.uuid = ev.uuid;
    return obj;
  }
  return null;
}

export function renderTranscript(view, opts) {
  const w = makeWriter();
  const { events } = view;
  const tools = pairTools(events.filter((ev) => visible(ev, opts)));
  const only = new Set(
    (opts.only || 'user,assistant,compact-summary').split(',').map((s) => s.trim()).filter(Boolean)
  );
  let hiddenSide = 0;
  let hiddenMeta = 0;
  let hiddenCmd = 0;
  for (const ev of events) {
    if (ev.sidechain && !opts.sidechain) { hiddenSide++; continue; }
    if (ev.kind === 'parse-error') {
      if (opts.json) w.log(JSON.stringify(formatEventJson(ev, opts, tools)));
      else w.log(header(ev, `PARSE ERROR: ${ev.error}`));
      continue;
    }
    if (!only.has(roleKey(ev))) continue;
    if (opts.noMeta && ev.kind === 'user' && ev.isMeta) { hiddenMeta++; continue; }
    if (opts.noCmd && ev.kind === 'user' && ev.isCommand) { hiddenCmd++; continue; }
    if (opts.json) {
      const rec = formatEventJson(ev, opts, tools);
      if (rec) w.log(JSON.stringify(rec));
    } else {
      printEvent(ev, opts, tools, w.log);
    }
  }
  if (!opts.json) {
    if (hiddenSide) w.log(`\n(${hiddenSide} sidechain events hidden — use --sidechain)`);
    if (hiddenMeta) w.log(`(${hiddenMeta} meta entries hidden — remove --no-meta to show)`);
    if (hiddenCmd) w.log(`(${hiddenCmd} command entries hidden — remove --no-cmd to show)`);
  }
  return w.result();
}

export function cmdTranscript(view, opts) {
  flushResult(renderTranscript(view, opts));
}

export function renderUser(view, opts) {
  const w = makeWriter();
  const { events } = view;
  for (const ev of events) {
    if (!isUserPrompt(ev) || !visible(ev, opts)) continue;
    const tags = ev.sidechain ? ['side'] : [];
    if (opts.json) {
      w.log(JSON.stringify({ idx: ev.idx, ts: ev.ts, tags, text: ev.text }));
    } else if (opts.full) {
      w.log(header(ev));
      w.log(ev.text);
      w.log();
    } else {
      const t = tags.length ? ` [${tags.join(',')}]` : '';
      w.log(`#${String(ev.idx).padEnd(5)} ${fmtTs(ev.ts)} ${trunc(oneLine(ev.text), opts.maxLen ?? 100)}${t}`);
    }
  }
  return w.result();
}

export function cmdUser(view, opts) {
  flushResult(renderUser(view, opts));
}

export function renderTools(view, opts) {
  const w = makeWriter();
  const { events } = view;
  const tools = pairTools(events.filter((ev) => visible(ev, opts)));
  const rows = [];
  for (const [id, p] of tools) {
    const ev = p.call;
    if (!visible(ev, opts)) continue;
    rows.push({
      idx: ev.idx,
      ts: ev.ts,
      name: p.block.name,
      input: toolBrief(p.block.input),
      isError: !!p.result?.isError,
      resultBytes: p.result ? Buffer.byteLength(p.result.text) : null,
      errorText: p.result?.isError ? p.result.text : undefined,
      hasResult: !!p.result,
      line: ev.line,
      toolUseId: id,
    });
  }
  rows.sort((a, b) => a.idx - b.idx);
  if (opts.json) {
    for (const r of rows) w.log(JSON.stringify(r));
    return w.result();
  }
  for (const r of rows) {
    const status = !r.hasResult ? '(no result)'
      : r.isError ? `ERROR ${trunc(oneLine(String(r.errorText).replace(/^<tool_use_error>\s*/, '')), opts.maxLen ?? 120)}`
      : r.resultBytes == null ? '' : fmtBytes(r.resultBytes);
    w.log(
      `#${String(r.idx).padEnd(5)} ${fmtTs(r.ts)} ${r.name.padEnd(12)} ${trunc(oneLine(r.input), opts.maxLen ?? 100)}`
    );
    w.log(`${' '.repeat(21)}← ${status}`);
  }
  w.log(`\ntotal: ${rows.length} calls, ${rows.filter((r) => r.isError).length} errors`);
  return w.result();
}

export function cmdTools(view, opts) {
  flushResult(renderTools(view, opts));
}

export function renderUsage(view, opts) {
  const w = makeWriter();
  const { events } = view;
  const assistants = events.filter((e) => e.kind === 'assistant' && visible(e, opts));
  if (opts.json) {
    for (const g of assistants)
      w.log(JSON.stringify({ idx: g.idx, ts: g.ts, model: g.model, usage: g.usage }));
    return w.result();
  }
  for (const g of assistants) {
    const u = g.usage || {};
    w.log(
      `#${String(g.idx).padEnd(5)} ${fmtTs(g.ts)} ${(g.model || '?').padEnd(10)} in ${num(u.input_tokens)} · cache-r ${num(u.cache_read_input_tokens)} · out ${num(u.output_tokens)}`
    );
  }
  const t = sumUsage(assistants);
  w.log(
    `\ntotal: ${t.msgs} msgs · input ${fmtTok(t.input)} · cache-read ${fmtTok(t.cacheRead)} · cache-create ${fmtTok(t.cacheCreate)} · output ${fmtTok(t.output)}`
  );
  return w.result();
}

export function cmdUsage(view, opts) {
  flushResult(renderUsage(view, opts));
}

export function renderGet(view, ref, opts) {
  const w = makeWriter();
  const { entries, events } = view;
  let ev = null;
  let rawEntry = null;
  if (/^\d+$/.test(ref)) {
    ev = events[Number(ref)];
    if (!ev) die(`no event #${ref} (view has events 0..${events.length - 1}; --include-current searches the full log)`);
  } else if (/^L\d+$/i.test(ref)) {
    const n = Number(ref.slice(1));
    rawEntry = entries.find((e) => e.line === n);
    if (!rawEntry) die(`no line ${n} (view has ${entries.length} lines; --include-current searches the full log)`);
  } else {
    const lower = ref.toLowerCase();
    ev = events.find((e) => e.uuid?.toLowerCase().startsWith(lower));
    if (!ev) rawEntry = entries.find((e) => e.uuid?.toLowerCase().startsWith(lower));
    if (!ev && !rawEntry) die(`no uuid matching prefix "${ref}"`);
  }
  if (rawEntry) {
    w.log(JSON.stringify(rawEntry, null, 2));
    return w.result();
  }
  const out = { ...ev };
  delete out.call;
  w.log(JSON.stringify(out, null, 2));
  return w.result();
}

export function cmdGet(view, ref, opts) {
  flushResult(renderGet(view, ref, opts));
}

export function renderGrep(view, pattern, opts) {
  const w = makeWriter();
  let re;
  try {
    re = new RegExp(pattern, opts.i ? 'gi' : 'g');
  } catch {
    re = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), opts.i ? 'gi' : 'g');
  }
  const { events } = view;
  let hits = 0;
  for (const ev of events) {
    if (!visible(ev, opts) || ev.kind === 'parse-error') continue;
    const parts = [];
    if (ev.kind === 'user') parts.push(ev.text);
    else if (ev.kind === 'compact-summary') parts.push(ev.text);
    else if (ev.kind === 'attachment') { if (ev.body) parts.push(ev.body); if (ev.name) parts.push(ev.name); }
    else if (ev.kind === 'assistant') {
      for (const b of ev.blocks) {
        if (b.type === 'text' && b.text) parts.push(b.text);
        else if (b.type === 'thinking' && opts.thinking) parts.push(b.thinking || '');
        else if (b.type === 'tool_use') parts.push(`${b.name} ${JSON.stringify(b.input)}`);
      }
    }
    if (ev.kind === 'tool-result') parts.push(ev.text);
    for (const s of parts) {
      re.lastIndex = 0;
      const m = re.exec(String(s));
      if (!m) continue;
      const at = m.index;
      const ctx =
        oneLine(s.slice(Math.max(0, at - 40), at)) +
        '⟦' + oneLine(m[0]) + '⟧' +
        oneLine(s.slice(at + m[0].length, at + m[0].length + 80));
      if (opts.json) w.log(JSON.stringify({ idx: ev.idx, ts: ev.ts, kind: ev.kind, text: ctx }));
      else w.log(`#${String(ev.idx).padEnd(5)} ${ev.kind.padEnd(11)} ${ctx}`);
      hits++;
      break; // one line per event
    }
  }
  if (!hits) w.warn('(no matches)');
  return w.result();
}

export function cmdGrep(view, pattern, opts) {
  flushResult(renderGrep(view, pattern, opts));
}

export function renderView(view, command, file, opts, extractSummaryMeta) {
  switch (command) {
    case 'summary':
      return renderSummary(view, file, opts, extractSummaryMeta);
    case 'transcript':
      return renderTranscript(view, opts);
    case 'user':
      return renderUser(view, opts);
    case 'tools':
      return renderTools(view, opts);
    case 'usage':
      return renderUsage(view, opts);
    default:
      die(`unknown view "${command}"`);
  }
}
