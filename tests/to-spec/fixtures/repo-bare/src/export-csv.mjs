// Minimal CSV exporter with no AGENTS.md, GLOSSARY, or ADR setup.

export function toCsv(rows, columns) {
  const header = columns.join(',');
  const body = rows.map((row) =>
    columns
      .map((col) => {
        const val = row[col] ?? '';
        const str = String(val);
        return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
      })
      .join(',')
  );
  return [header, ...body].join('\n');
}
