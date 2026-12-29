/**
 * GSTR-1 style summaries (specs §18.5), built only from stored invoice snapshots and credit note
 * lines; nothing is recalculated from today's rates. Pure.
 */
import { config } from '@/config';
import { addDaysInTz, financialYear, formatDate, parseDay } from '@/lib/datetime';
import { getStateByGstCode } from '@/lib/india/states';
import { invoiceLines, type InvoiceLine } from '@/modules/orders/invoice';
import type { OrderWithItems } from '@/modules/orders/service';
import type { CreditNoteLine } from '@/db/schema/orders';
import type { ReportColumn, ReportTable } from './report-table';

export type GstInvoice = OrderWithItems & { invoiceNumber: string; invoicedAt: Date };

export type GstCreditNote = {
  number: string;
  createdAt: Date;
  lines: CreditNoteLine[];
  order: Pick<
    GstInvoice,
    'invoiceNumber' | 'invoicedAt' | 'customerGstin' | 'placeOfSupply' | 'billingAddress'
  >;
};

/** A calendar month of a financial year, e.g. ("26-27", 1) is January 2027. */
export function gstPeriod(fy: string, month: number) {
  const startYear = 2000 + Number(fy.slice(0, 2));
  const year = month >= 4 ? startYear : startYear + 1;
  const day = (y: number, m: number) => parseDay(`${y}-${String(m).padStart(2, '0')}-01`);
  return {
    from: day(year, month),
    to: month === 12 ? day(year + 1, 1) : day(year, month + 1),
  };
}

/** The current financial year and the ones before it, newest first. */
export function recentFinancialYears(count = 4, now = new Date()) {
  return Array.from({ length: count }, (_, i) => financialYear(addDaysInTz(now, -365 * i)));
}

const rate = (bps: number) => `${bps / 100}%`;
const place = (code: string) => `${code} - ${getStateByGstCode(code)?.name ?? 'Unknown'}`;

type Taxable = Pick<
  InvoiceLine,
  'taxableValue' | 'cgst' | 'sgst' | 'igst' | 'lineTotal' | 'rateBps'
>;
const AMOUNTS = ['taxableValue', 'cgst', 'sgst', 'igst', 'lineTotal'] as const;
type Sums = Record<(typeof AMOUNTS)[number], number>;

const zero = (): Sums => ({ taxableValue: 0, cgst: 0, sgst: 0, igst: 0, lineTotal: 0 });
const add = (sums: Sums, line: Taxable) => {
  for (const key of AMOUNTS) sums[key] += line[key];
  return sums;
};
const values = (s: Sums) => AMOUNTS.map((key) => s[key]);
const amountColumns: ReportColumn[] = [
  { label: 'Taxable value', kind: 'money' },
  { label: 'CGST', kind: 'money' },
  { label: 'SGST', kind: 'money' },
  { label: 'IGST', kind: 'money' },
  { label: 'Total', kind: 'money' },
];

/** Sum lines into groups, keeping the first line of each group for its labels. */
function groupLines<L extends Taxable>(lines: L[], key: (line: L) => string) {
  const groups = new Map<string, { first: L; lines: L[]; sums: Sums }>();
  for (const line of lines) {
    const id = key(line);
    const group = groups.get(id) ?? { first: line, lines: [], sums: zero() };
    group.lines.push(line);
    add(group.sums, line);
    groups.set(id, group);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, group]) => group);
}

function b2cSummary(invoices: GstInvoice[]): ReportTable {
  const lines = invoices
    .filter((o) => !o.customerGstin)
    .flatMap((o) => invoiceLines(o).map((line) => ({ ...line, pos: o.placeOfSupply })));
  return {
    title: 'B2C sales by state and rate',
    columns: [{ label: 'Place of supply' }, { label: 'Rate' }, ...amountColumns],
    rows: groupLines(lines, (l) => `${l.pos}:${String(l.rateBps).padStart(5, '0')}`).map((g) => [
      place(g.first.pos),
      rate(g.first.rateBps),
      ...values(g.sums),
    ]),
  };
}

function b2bInvoices(invoices: GstInvoice[]): ReportTable {
  return {
    title: 'B2B invoices',
    columns: [
      { label: 'Invoice' },
      { label: 'Date' },
      { label: 'Customer GSTIN' },
      { label: 'Customer' },
      { label: 'Place of supply' },
      { label: 'Rate' },
      ...amountColumns,
    ],
    rows: invoices
      .filter((o) => o.customerGstin)
      .flatMap((o) =>
        groupLines(invoiceLines(o), (l) => String(l.rateBps).padStart(5, '0')).map((g) => [
          o.invoiceNumber,
          formatDate(o.invoicedAt),
          o.customerGstin,
          o.billingAddress.fullName,
          place(o.placeOfSupply),
          rate(g.first.rateBps),
          ...values(g.sums),
        ]),
      ),
  };
}

/** The tax class label when its HSN matches, else the first product's name (without options). */
function hsnDescription(hsn: string, firstLine: string) {
  const taxClass = Object.values(config.tax.gst.classes).find((c) => c.hsn === hsn);
  return taxClass?.label ?? firstLine.split(' · ')[0]!;
}

function hsnSummary(invoices: GstInvoice[]): ReportTable {
  const lines = invoices.flatMap(invoiceLines);
  const key = (l: InvoiceLine) => `${l.hsnCode ?? '~'}:${String(l.rateBps).padStart(5, '0')}`;
  return {
    title: 'HSN summary',
    description:
      'Invoiced goods, before credit notes. Shipping and COD fees have no HSN; your accountant may add them to the goods.',
    columns: [
      { label: 'HSN' },
      { label: 'Description' },
      { label: 'UQC' },
      { label: 'Quantity', kind: 'number' },
      { label: 'Rate' },
      ...amountColumns,
    ],
    rows: groupLines(lines, key).map((g) => [
      g.first.hsnCode ?? '',
      g.first.hsnCode ? hsnDescription(g.first.hsnCode, g.first.description) : 'Shipping and fees',
      'NOS',
      g.lines.reduce((sum, l) => sum + l.quantity, 0),
      rate(g.first.rateBps),
      ...values(g.sums),
    ]),
  };
}

function creditNoteList(notes: GstCreditNote[]): ReportTable {
  return {
    title: 'Credit notes',
    columns: [
      { label: 'Credit note' },
      { label: 'Date' },
      { label: 'Invoice' },
      { label: 'Invoice date' },
      { label: 'Type' },
      { label: 'Customer GSTIN' },
      { label: 'Place of supply' },
      { label: 'Rate' },
      ...amountColumns,
    ],
    rows: notes.flatMap(({ number, createdAt, lines, order }) =>
      groupLines(lines, (l) => String(l.rateBps).padStart(5, '0')).map((g) => [
        number,
        formatDate(createdAt),
        order.invoiceNumber,
        formatDate(order.invoicedAt),
        order.customerGstin ? 'B2B' : 'B2C',
        order.customerGstin ?? '',
        place(order.placeOfSupply),
        rate(g.first.rateBps),
        ...values(g.sums),
      ]),
    ),
  };
}

function documentSummary(
  invoices: GstInvoice[],
  cancelled: GstInvoice[],
  notes: GstCreditNote[],
): ReportTable {
  const row = (kind: string, numbers: string[], cancelledCount: number) => {
    const sorted = [...numbers].sort();
    return [
      kind,
      sorted[0] ?? '',
      sorted.at(-1) ?? '',
      sorted.length,
      cancelledCount,
      sorted.length - cancelledCount,
    ];
  };
  const all = [...invoices, ...cancelled].map((o) => o.invoiceNumber);
  return {
    title: 'Documents issued',
    noTotals: true,
    description: cancelled.length
      ? `Cancelled invoices (orders cancelled before payment) are left out of the sales above: ${cancelled
          .map((o) => o.invoiceNumber)
          .sort()
          .join(', ')}.`
      : undefined,
    columns: [
      { label: 'Document' },
      { label: 'From' },
      { label: 'To' },
      { label: 'Issued', kind: 'number' },
      { label: 'Cancelled', kind: 'number' },
      { label: 'Net', kind: 'number' },
    ],
    rows: [
      row('Invoices', all, cancelled.length),
      row(
        'Credit notes',
        notes.map((n) => n.number),
        0,
      ),
    ],
  };
}

function monthSummary(invoices: GstInvoice[], notes: GstCreditNote[]): ReportTable {
  const sales = invoices.flatMap(invoiceLines).reduce<Sums>(add, zero());
  const credits = notes.flatMap((n) => n.lines).reduce<Sums>(add, zero());
  return {
    title: 'Summary',
    noTotals: true,
    columns: [{ label: '' }, ...amountColumns],
    rows: [
      ['Invoices', ...values(sales)],
      ['Less credit notes', ...values(credits)],
      ['Net', ...AMOUNTS.map((key) => sales[key] - credits[key])],
    ],
  };
}

export const GST_SECTIONS = ['summary', 'b2c', 'b2b', 'hsn', 'credit-notes', 'documents'] as const;
export type GstSection = (typeof GST_SECTIONS)[number];

/**
 * All sections for a month. An invoice whose order was cancelled without any credit note (never
 * paid) counts as a cancelled document, not a sale.
 */
export function gstReport(
  issued: (GstInvoice & { hasCreditNote: boolean })[],
  notes: GstCreditNote[],
): Record<GstSection, ReportTable> {
  const isCancelled = (o: (typeof issued)[number]) => o.status === 'cancelled' && !o.hasCreditNote;
  const invoices = issued.filter((o) => !isCancelled(o));
  return {
    summary: monthSummary(invoices, notes),
    b2c: b2cSummary(invoices),
    b2b: b2bInvoices(invoices),
    hsn: hsnSummary(invoices),
    'credit-notes': creditNoteList(notes),
    documents: documentSummary(invoices, issued.filter(isCancelled), notes),
  };
}
