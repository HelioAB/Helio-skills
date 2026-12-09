// format.mjs — shared formatting, text truncation, and tool-summary helpers.
// Zero dependencies, Node >= 18.

export function die(msg) {
  console.error(`error: ${msg}`);
  process.exit(1);
}

export const pad2 = (x) => String(x).padStart(2, '0');

export function trunc(s, n) {
  s = String(s ?? '');
  return s.length > n ? s.slice(0, n) + '…' : s;
}

export const oneLine = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

export function fmtTs(iso) {
  if (!iso) return '?';
  const d = new Date(iso);
  if (isNaN(d)) return '?';
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

export function fmtDate(iso) {
  if (!iso) return '?';
  const d = new Date(iso);
  if (isNaN(d)) return '?';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${fmtTs(iso)}`;
}

export function fmtDur(ms) {
  if (!(ms >= 0)) return '?';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h${m % 60}m`;
}

export function fmtBytes(n) {
  if (n < 1024) return `${n}B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)}KB`;
  return `${(n / 1024 / 1024).toFixed(1)}MB`;
}

export function fmtTok(n) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e4) return `${Math.round(n / 1e3)}k`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}k`;
  return String(n);
}

export const num = (n) => (n ?? 0).toLocaleString('en-US');

export function toolBrief(input) {
  if (typeof input === 'string') return input;
  const i = input || {};
  if (Array.isArray(i.questions))
    return i.questions.map((q) => q?.question || '').filter(Boolean).join(' | ');
  for (const k of [
    'file_path', 'path', 'Path', 'notebook_path', 'command', 'CommandLine',
    'cmd', 'pattern', 'query', 'url', 'skill', 'prompt', 'description',
    'script', 'agent_type', 'toolSummary', 'DirectoryPath', 'TargetFile',
  ]) {
    if (typeof i[k] === 'string' && i[k]) return i[k];
  }
  const j = JSON.stringify(i);
  return j === '{}' ? '' : j;
}

// Detect non-zero exit codes in shell/command tool outputs (e.g.
// "Command exited with code 1." or "Process exited with code 2").
export function detectExitCodeError(text) {
  if (typeof text !== 'string' || !text) return false;
  const m = text.match(/\b(?:Command|Process)\s+exited\s+with\s+code\s+(-?\d+)\b/i);
  if (m && Number(m[1]) !== 0) return true;
  const m2 = text.match(/(?:^|\n)Exit code:\s*(-?\d+)\b/i);
  if (m2 && Number(m2[1]) !== 0) return true;
  return false;
}
