/** A report table with a totals row and a CSV download link. */
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatMoney } from '@/lib/money';
import { columnTotals, type ReportColumn, type ReportTable } from '../report-table';

const align = (column: ReportColumn) =>
  column.kind === 'money' || column.kind === 'number' ? 'text-right tabular-nums' : undefined;

const show = (column: ReportColumn, value: string | number | null) =>
  column.kind === 'money' && typeof value === 'number' ? formatMoney(value) : value;

export function ReportView({ table, csvHref }: { table: ReportTable; csvHref: string }) {
  const { title, description, columns, rows } = table;
  const totals = !table.noTotals && rows.length > 1 ? columnTotals(table) : null;

  return (
    <section aria-label={title} className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Button asChild variant="outline" size="sm">
          <a href={csvHref} download>
            <Download />
            CSV
          </a>
        </Button>
      </div>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column.label} className={align(column)}>
                  {column.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, i) => (
              <TableRow key={i}>
                {columns.map((column, j) => (
                  <TableCell key={column.label} className={align(column)}>
                    {show(column, row[j] ?? null)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-16 text-center text-muted-foreground"
                >
                  Nothing in this period.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
          {totals && (
            <TableFooter>
              <TableRow>
                {columns.map((column, i) => (
                  <TableCell key={column.label} className={align(column)}>
                    {i === 0 ? 'Total' : show(column, totals[i] ?? null)}
                  </TableCell>
                ))}
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>
    </section>
  );
}
