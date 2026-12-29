/** Itemised, HSN-wise amounts with the tax split, for invoices and credit notes. */
import { amountInWordsINR } from '@/lib/india/words';
import { formatMoney } from '@/lib/money';
import { config } from '@/config';

export type TaxLine = {
  description: string;
  sku?: string | null;
  hsnCode: string | null;
  quantity: number;
  unitPrice?: number;
  discount?: number;
  taxableValue: number;
  rateBps: number;
  taxAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  lineTotal: number;
};

type Column = { header: string; cell: (line: TaxLine) => string; total?: number };

export function TaxLinesTable({ lines, totalLabel }: { lines: TaxLine[]; totalLabel: string }) {
  const sum = (value: (line: TaxLine) => number) => lines.reduce((s, l) => s + value(l), 0);
  const total = sum((l) => l.lineTotal);
  const cgst = sum((l) => l.cgst);
  const igst = sum((l) => l.igst);
  const tax = sum((l) => l.taxAmount);
  const hasDiscount = lines.some((l) => l.discount);
  const money = (amount?: number) => (amount ? formatMoney(amount) : '—');

  const taxColumns: Column[] =
    cgst > 0
      ? [
          { header: 'CGST', cell: (l) => money(l.cgst), total: cgst },
          { header: 'SGST', cell: (l) => money(l.sgst), total: sum((l) => l.sgst) },
        ]
      : igst > 0
        ? [{ header: 'IGST', cell: (l) => money(l.igst), total: igst }]
        : tax > 0
          ? [{ header: 'Tax', cell: (l) => money(l.taxAmount), total: tax }]
          : [];
  const columns: Column[] = [
    { header: 'HSN', cell: (l) => l.hsnCode ?? '—' },
    { header: 'Qty', cell: (l) => String(l.quantity) },
    ...(lines.some((l) => l.unitPrice !== undefined)
      ? [{ header: 'Unit price', cell: (l: TaxLine) => money(l.unitPrice) }]
      : []),
    ...(hasDiscount ? [{ header: 'Discount', cell: (l: TaxLine) => money(l.discount) }] : []),
    ...(tax > 0
      ? [
          {
            header: 'Taxable',
            cell: (l: TaxLine) => money(l.taxableValue),
            total: sum((l) => l.taxableValue),
          },
          { header: 'Rate', cell: (l: TaxLine) => `${l.rateBps / 100}%` },
        ]
      : []),
    ...taxColumns,
    { header: 'Total', cell: (l) => formatMoney(l.lineTotal), total },
  ];

  return (
    <>
      <table className="w-full border-collapse [&_td]:border [&_td]:p-1 [&_th]:border [&_th]:p-1">
        <thead className="bg-gray-100 text-left">
          <tr>
            <th>Description</th>
            {columns.map((c) => (
              <th key={c.header} className="text-right">
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lines.map((line, index) => (
            <tr key={index}>
              <td>
                {line.description}
                {line.sku && <span className="block text-gray-500">{line.sku}</span>}
              </td>
              {columns.map((c) => (
                <td key={c.header} className="text-right whitespace-nowrap">
                  {c.cell(line)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot className="font-semibold">
          <tr>
            <td>{totalLabel}</td>
            {columns.map((c) => (
              <td key={c.header} className="text-right whitespace-nowrap">
                {c.total === undefined ? '' : formatMoney(c.total)}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
      {config.localization.currency === 'INR' && (
        <p>
          <span className="font-semibold">Amount in words:</span> {amountInWordsINR(total)}
        </p>
      )}
    </>
  );
}
