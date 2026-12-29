/**
 * Sales and GST reports against a real database (see tests/helpers/db.ts). The test orders are
 * moved to January 2001, so other data can't change the numbers.
 */
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { parseDateRange } from '@/lib/date-range';
import { testDatabaseUrl } from '../../../tests/helpers/db';
import { createTestStore, type TestStore } from '../../../tests/helpers/store';

// A GST-registered seller, so invoices carry tax.
vi.mock('@/config', async () => {
  const { makeConfig } = await import('../../../tests/helpers/config');
  return { config: makeConfig({ tax: { gst: { gstin: '29AAPFU0939F1ZR' } } }) };
});
vi.mock('@/modules/notifications/send', () => ({
  notifyAdminsNewOrder: vi.fn(),
  sendOrderConfirmation: vi.fn(async () => true),
  sendOrderShipped: vi.fn(async () => true),
  sendOrderDelivered: vi.fn(async () => true),
  sendOrderCancelled: vi.fn(async () => true),
  sendRefundProcessed: vi.fn(async () => true),
}));

const day = parseDateRange({ range: 'custom', from: '2001-01-10', to: '2001-01-10' });

describe.skipIf(!testDatabaseUrl)('sales and GST reports', { timeout: 180_000 }, () => {
  let store: TestStore;
  let reports: typeof import('./reports.service');
  let gst: typeof import('./gst-reports.service');
  let paid: Awaited<ReturnType<TestStore['place']>>;
  let unpaid: typeof paid;
  let business: typeof paid;
  let cancelled: typeof paid;
  let refund: number;

  beforeAll(async () => {
    store = await createTestStore();
    const [fulfilment, shipping, refunds] = await Promise.all([
      import('@/modules/orders/fulfilment'),
      import('@/modules/shipping/shipments'),
      import('@/modules/orders/refunds'),
    ]);
    [reports, gst] = await Promise.all([
      import('./reports.service'),
      import('./gst-reports.service'),
    ]);
    const { variantId } = await store.product({ price: 100000, stock: 20 });
    paid = await store.place([[variantId, 2]]);
    unpaid = await store.place([[variantId, 1]]);
    business = await store.place([[variantId, 1]]);
    cancelled = await store.place([[variantId, 1]]);

    await shipping.createShipmentForOrder(paid.id, { carrier: 'X', trackingNumber: 'R1' }, 'a');
    await fulfilment.markDelivered(paid.id, 'a');
    await fulfilment.markCodPaid(paid.id, 'a');
    const items = [{ orderItemId: paid.items[0]!.id, quantity: 1 }];
    refund = (await refunds.refundOrder(paid.id, { items, reason: 'Damaged', utr: 'U1' })).amount;
    await fulfilment.cancelOrder(cancelled.id, { reason: 'Changed mind', actorId: 'a' });

    const { orders, creditNotes } = store.schema;
    const ids = [paid.id, unpaid.id, business.id, cancelled.id];
    const at = new Date('2001-01-10T23:30:00+05:30');
    await store.db
      .update(orders)
      .set({ placedAt: at, invoicedAt: at })
      .where(inArray(orders.id, ids));
    await store.db
      .update(orders)
      .set({ customerGstin: '27AAPFU0939F1ZV' })
      .where(eq(orders.id, business.id));
    await store.db
      .update(creditNotes)
      .set({ createdAt: new Date('2001-01-20T10:00:00+05:30') })
      .where(eq(creditNotes.orderId, paid.id));
  }, 120_000);

  afterAll(async () => {
    await store.cleanup();
  }, 60_000);

  it('counts collected money less refunds, on the IST day', async () => {
    const { current, previous } = await reports.getKpis(day);
    expect(current).toMatchObject({ orders: 3, revenue: paid.total - refund, codOrders: 3 });
    expect(previous.orders).toBe(0);
    const table = await reports.getSalesReport('day', day);
    expect(table.rows).toEqual([['2001-01-10', 1, paid.total, refund, paid.total - refund]]);
    const [top] = await reports.getTopProducts(day);
    expect(top).toMatchObject({ units: 1, sales: paid.items[0]!.lineTotal - refund });
    expect((await reports.getRevenueSeries(day)).points).toEqual([
      { key: '2001-01-10', sales: paid.total - refund, orders: 3 },
    ]);
  });

  it('reconciles GST sections with the invoices and credit notes', async () => {
    const report = await gst.getGstReport('00-01', 1);
    const total = (rows: (string | number | null)[][]) =>
      rows.reduce((sum, row) => sum + Number(row.at(-1)), 0);
    const invoiced = paid.total + unpaid.total + business.total;
    expect(report.summary.rows.map((r) => r.at(-1))).toEqual([invoiced, refund, invoiced - refund]);
    expect(total(report.b2c.rows) + total(report.b2b.rows)).toBe(invoiced);
    expect(total(report.hsn.rows)).toBe(invoiced);
    expect(total(report['credit-notes'].rows)).toBe(refund);
    expect(report.b2b.rows[0]![2]).toBe('27AAPFU0939F1ZV');
    expect(report.documents.rows[0]!.slice(3)).toEqual([4, 1, 3]);
    expect(report.documents.description).toContain(cancelled.invoiceNumber);
  });
});
