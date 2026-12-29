/** CSV for spreadsheet downloads. Usage: toCsv(['Email'], [['a@b.com']]) */

/**
 * Quotes every cell; a leading = + - @ is defused so spreadsheets don't run it as a formula.
 * Plain negative numbers stay numbers.
 */
function cell(value: string | number | null): string {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text) && !/^-\d+(\.\d+)?$/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(header: string[], rows: (string | number | null)[][]): string {
  return [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
}

/** A CSV download; the BOM makes spreadsheets read it as UTF-8. */
export function csvResponse(filename: string, csv: string): Response {
  return new Response(`\uFEFF${csv}`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}
