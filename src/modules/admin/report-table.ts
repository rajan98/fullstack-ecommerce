/** A report as rows and typed columns, shown as an HTML table and downloaded as CSV. Pure. */
import { toCsv } from '@/lib/csv';
import { fromMinor } from '@/lib/money';

export type ReportColumn = { label: string; kind?: 'text' | 'number' | 'money' };

export type ReportTable = {
  title: string;
  description?: string;
  columns: ReportColumn[];
  rows: (string | number | null)[][];
  /** Set when adding up the columns would be meaningless. */
  noTotals?: boolean;
};

/** Money columns are written as plain rupee amounts (e.g. 1299.50), for spreadsheets. */
export function reportCsv({ columns, rows }: ReportTable): string {
  return toCsv(
    columns.map((c) => c.label),
    rows.map((row) =>
      row.map((value, i) =>
        columns[i]?.kind === 'money' && typeof value === 'number'
          ? fromMinor(value).toFixed(2)
          : value,
      ),
    ),
  );
}

/** Column sums for the totals row; blank for text and rate columns. */
export function columnTotals({ columns, rows }: ReportTable): (number | null)[] {
  return columns.map((column, i) =>
    column.kind === 'money' || column.kind === 'number'
      ? rows.reduce((sum, row) => sum + (Number(row[i]) || 0), 0)
      : null,
  );
}
