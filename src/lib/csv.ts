/**
 * CSV generation and download.
 *
 * Shared by every screen that exports records (Faculty reports, the user
 * directory) so an exported file is escaped and formatted the same way
 * wherever it comes from.
 */

/**
 * RFC 4180 escaping: every field is quoted, inner quotes are doubled, and new
 * lines stay inside the quoted field rather than breaking the row.
 */
export function escapeCsvValue(value: unknown): string {
  if (value === null || value === undefined) return '""';
  const text = String(value).replace(/\r\n|\r|\n/g, '\n');
  return `"${text.replace(/"/g, '""')}"`;
}

/** Joins rows (arrays of values) into a CSV document. */
export function buildCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(escapeCsvValue).join(',')];
  for (const row of rows) lines.push(row.map(escapeCsvValue).join(','));
  return lines.join('\r\n');
}

/**
 * Triggers the download. Returns a result rather than throwing, so the caller
 * can tell the user what happened — and never reports a successful export
 * when no file was produced.
 */
export function downloadCsv(
  filename: string,
  contents: string
): { ok: boolean; message: string } {
  try {
    if (!contents) return { ok: false, message: 'There was nothing to export.' };
    // The BOM keeps Excel from mis-reading non-ASCII names.
    const blob = new Blob([`\uFEFF${contents}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // Release the object URL once the browser has started the download.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true, message: '' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'The export could not be generated.',
    };
  }
}

/** Filenames stay sortable and unambiguous: users_directory_2026-10-19.csv */
export function datedFilename(prefix: string, when = new Date()): string {
  return `${prefix}_${when.toISOString().slice(0, 10)}.csv`;
}