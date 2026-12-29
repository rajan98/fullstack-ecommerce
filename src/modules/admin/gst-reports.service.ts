/** Invoices and credit notes issued in a month, summarised for GST filing. */
import 'server-only';
import { and, asc, gte, isNotNull, lt } from 'drizzle-orm';
import { db } from '@/db/client';
import { creditNotes, orders } from '@/db/schema';
import { gstPeriod, gstReport, type GstCreditNote, type GstInvoice } from './gst-summary';

export async function getGstReport(fy: string, month: number) {
  const { from, to } = gstPeriod(fy, month);
  const [invoiced, notes] = await Promise.all([
    db.query.orders.findMany({
      where: and(
        isNotNull(orders.invoiceNumber),
        gte(orders.invoicedAt, from),
        lt(orders.invoicedAt, to),
      ),
      with: { items: true, creditNotes: { columns: { id: true } } },
      orderBy: asc(orders.invoiceNumber),
    }),
    db.query.creditNotes.findMany({
      where: and(gte(creditNotes.createdAt, from), lt(creditNotes.createdAt, to)),
      with: { order: true },
      orderBy: asc(creditNotes.number),
    }),
  ]);
  return gstReport(
    invoiced.map(({ creditNotes: credited, ...order }) => ({
      ...(order as unknown as GstInvoice),
      hasCreditNote: credited.length > 0,
    })),
    notes as unknown as GstCreditNote[],
  );
}
