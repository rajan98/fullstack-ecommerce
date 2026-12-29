/** CSV for spreadsheet downloads. Usage: toCsv(['Email'], [['a@b.com']]) */

/** Quotes every cell; a leading = + - @ is defused so spreadsheets don't run it as a formula. */
function cell(value: string | number | null): string {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(header: string[], rows: (string | number | null)[][]): string {
  return [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
}
