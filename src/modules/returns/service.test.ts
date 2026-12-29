import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { testDatabaseUrl } from '../../../tests/helpers/db';
import { createTestStore, type TestStore } from '../../../tests/helpers/store';

vi.mock('@/modules/notifications/send', () => ({
  notifyAdminsNewOrder: vi.fn(),
  sendOrderConfirmation: vi.fn(async () => true),
  sendOrderShipped: vi.fn(async () => true),
  sendOrderDelivered: vi.fn(async () => true),
  sendRefundProcessed: vi.fn(async () => true),
  sendReturnUpdate: vi.fn(async () => true),
}));

describe.skipIf(!testDatabaseUrl)('returns', { timeout: 180_000 }, () => {
  let store: TestStore;
  let returns: typeof import('./service');
  let fulfilment: typeof import('@/modules/orders/fulfilment');
  let shipping: typeof import('@/modules/shipping/shipments');
  let orders: typeof import('@/modules/orders/service');
  let queries: typeof import('@/modules/orders/queries');
  let refunds: typeof import('@/modules/orders/refunds');

  beforeAll(async () => {
    store = await createTestStore();
    [returns, fulfilment, shipping, orders, queries, refunds] = await Promise.all([
      import('./service'),
      import('@/modules/orders/fulfilment'),
      import('@/modules/shipping/shipments'),
      import('@/modules/orders/service'),
      import('@/modules/orders/queries'),
      import('@/modules/orders/refunds'),
    ]);
  });

  afterAll(async () => {
    await store.cleanup();
  });

  async function delivered(orderId: string) {
    await shipping.createShipmentForOrder(
      orderId,
      { carrier: 'BlueDart', trackingNumber: 'X1' },
      'staff-1',
    );
    await fulfilment.markDelivered(orderId, 'staff-1');
    return orders.getOrder(orderId);
  }

  const request = (orderItemId: string, extra: { exchangeVariantId?: string } = {}) => ({
    type: extra.exchangeVariantId ? ('exchange' as const) : ('return' as const),
    items: [{ orderItemId, quantity: 1, ...extra }],
    reason: 'Size too small',
    comment: '',
    imageKeys: [],
  });
  const actor = { userId: null, actorId: 'customer' };

  it('offers returns only for delivered, returnable items inside the window', async () => {
    const shirt = await store.product();
    const sock = await store.product({ tags: ['non-returnable'] });
    const order = await store.place([
      [shirt.variantId, 1],
      [sock.variantId, 1],
    ]);
    expect((await returns.getReturnOptions(order)).items).toEqual([]);

    const done = await delivered(order.id);
    const options = await returns.getReturnOptions(done);
    expect(options.items).toMatchObject([{ remaining: 1 }]);
    expect(options.deadline!.getTime()).toBeGreaterThan(Date.now() + 6 * 86_400_000);
    const later = new Date(options.deadline!.getTime());
    expect((await returns.getReturnOptions(done, later)).items).toEqual([]);
  });

  it('exchanges a size: reserves it, restocks the old one and ships a zero-value order', async () => {
    const shirt = await store.product({ stock: 3 });
    const large = await store.size(shirt.id, 'L', 2, 50000);
    const order = await delivered((await store.place([[shirt.variantId, 1]])).id);
    const item = order.items[0]!;

    const id = await returns.createReturnRequest(
      order,
      request(item.id, { exchangeVariantId: large }),
      actor,
    );
    await expect(returns.createReturnRequest(order, request(item.id), actor)).rejects.toThrow(
      'can’t be returned',
    );
    await returns.approveReturn(id, 'staff-1');
    expect(await store.stockOf(large)).toBe(1);
    await returns.markReturnReceived(id, 'staff-1');
    expect(await store.stockOf(shirt.variantId)).toBe(3);
    const replacementId = await returns.completeExchange(id, 'staff-1');

    const replacement = await orders.getOrder(replacementId);
    expect(replacement).toMatchObject({ total: 0, status: 'confirmed', invoiceNumber: null });
    expect(replacement.items).toMatchObject([{ variantId: large, lineTotal: 0, size: 'L' }]);
    expect(await store.stockOf(large)).toBe(1);
    expect((await returns.getReturnOptions(replacement)).items).toEqual([]);
  });

  it('refuses the same item twice, and units already refunded by hand', async () => {
    const shirt = await store.product();
    const order = await delivered((await store.place([[shirt.variantId, 1]])).id);
    await fulfilment.markCodPaid(order.id, 'staff-1');
    const id = order.items[0]!.id;
    const twice = { ...request(id), items: [request(id).items[0]!, request(id).items[0]!] };
    await expect(returns.createReturnRequest(order, twice, actor)).rejects.toThrow('once');

    const items = [{ orderItemId: id, quantity: 1 }];
    await refunds.refundOrder(order.id, { items, reason: 'Damaged', utr: 'U' });
    expect((await returns.getReturnOptions(await orders.getOrder(order.id))).items).toEqual([]);
  });

  it('refunds what is left after a goodwill refund, and only once', async () => {
    const shirt = await store.product();
    const order = await delivered((await store.place([[shirt.variantId, 1]])).id);
    await fulfilment.markCodPaid(order.id, 'staff-1');
    await refunds.refundOrder(order.id, { amount: 10000, reason: 'Late', utr: 'U1' });
    const id = await returns.createReturnRequest(order, request(order.items[0]!.id), actor);
    await returns.approveReturn(id, 'staff-1');
    await returns.markReturnReceived(id, 'staff-1');

    const results = await Promise.allSettled([
      returns.refundReturn(id, { utr: 'U2' }, 'admin-1'),
      returns.refundReturn(id, { utr: 'U3' }, 'admin-1'),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    const { creditNotes, payments } = await queries.getOrderRecords(order.id);
    // ₹100 goodwill was shared with shipping, so the item is credited exactly ₹500 overall.
    expect(creditNotes.map((n) => n.amount)).toEqual([10000, 40893]);
    expect(creditNotes.flatMap((n) => n.lines).map((l) => l.lineTotal)).toEqual([9107, 893, 40893]);
    expect(payments[0]!.refundedAmount).toBe(50893);
  });

  it('refunds a received return with a credit note for the returned units only', async () => {
    const shirt = await store.product();
    const order = await delivered((await store.place([[shirt.variantId, 2]])).id);
    await fulfilment.markCodPaid(order.id, 'staff-1');
    const id = await returns.createReturnRequest(order, request(order.items[0]!.id), actor);
    await expect(returns.refundReturn(id, { utr: 'U' }, 'admin-1')).rejects.toThrow('received');
    await returns.approveReturn(id, 'staff-1');
    await returns.markReturnReceived(id, 'staff-1');
    await returns.refundReturn(id, { utr: 'UTR9' }, 'admin-1');

    const [note] = (await queries.getOrderRecords(order.id)).creditNotes;
    expect(note).toMatchObject({ amount: 50000, returnRequestId: id });
    const [row] = await store.db
      .select()
      .from(store.schema.returnRequests)
      .where(eq(store.schema.returnRequests.id, id));
    expect(row).toMatchObject({ status: 'refunded', refundAmount: 50000, refundMethod: 'bank' });
  });
});
