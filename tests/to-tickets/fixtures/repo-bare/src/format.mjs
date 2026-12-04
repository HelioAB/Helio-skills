// Minimal utility in a bare repository with no AGENTS.md, no GLOSSARY, no ADRs, and no specs/.

export function formatDuration(ms) {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}
