import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { testDatabaseUrl } from '../../../tests/helpers/db';
import { createTestStore, type TestStore } from '../../../tests/helpers/store';
import type { PaymentMethodId } from '@/config/schema';

const gateway = vi.hoisted(() => ({ refunds: [] as { amount: number; idempotencyKey: string }[] }));

// A GST-registered seller, so credit notes have tax to reverse.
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
  sendReturnUpdate: vi.fn(async () => true),
}));
vi.mock('@/adapters/payment', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/adapters/payment')>();
  const razorpay = {
    id: 'razorpay',
    createPayment: async (input: { orderNumber: string }) => ({
      kind: 'client',
      providerRef: `${input.orderNumber}-rzp`,
      clientPayload: {},
    }),
    refund: async (input: { amount: number; idempotencyKey: string }) => {
      gateway.refunds.push(input);
      return { refundRef: `rfnd_${gateway.refunds.length}` };
    },
  };
  return {
    getPayment: (id: PaymentMethodId) => (id === 'razorpay' ? razorpay : actual.getPayment(id)),
    getEnabledPayments: () => [
      { id: 'razorpay', label: 'Pay online' },
      { id: 'cod', label: 'Cash on Delivery' },
    ],
  };
});

describe.skipIf(!testDatabaseUrl)('order management', { timeout: 180_000 }, () => {
  let store: TestStore;
  let fulfilment: typeof import('./fulfilment');
  let shipping: typeof import('@/modules/shipping/shipments');
  let refunds: typeof import('./refunds');
  let queries: typeof import('./queries');
  let orders: typeof import('./service');
  let checkout: typeof import('@/modules/checkout/service');
  let customer: typeof import('./customer');

  beforeAll(async () => {
    store = await createTestStore();
    [fulfilment, shipping, refunds, queries, orders, checkout, customer] = await Promise.all([
      import('./fulfilment'),
      import('@/modules/shipping/shipments'),
      import('./refunds'),
      import('./queries'),
      import('./service'),
      import('@/modules/checkout/service'),
      import('./customer'),
    ]);
  });

  afterAll(async () => {
    await store.cleanup();
  });

  const tracking = { carrier: 'Delhivery', trackingNumber: 'AWB123' };
  const events = async (id: string) => (await queries.getOrderEvents(id)).map((e) => e.message);

  async function placed(quantity = 1, stock = 10) {
    const product = await store.product({ stock });
    return { order: await store.place([[product.variantId, quantity]]), product };
  }

  async function paidOnline(quantity = 1) {
    const product = await store.product();
    const order = await store.place([[product.variantId, quantity]], { method: 'razorpay' });
    await checkout.markPaymentSucceeded({
      provider: 'razorpay',
      providerRef: `${order.orderNumber}-rzp`,
      paymentId: 'pay_1',
    });
    return { order: await orders.getOrder(order.id), product };
  }

  it('ships, delivers and records each step in the timeline', async () => {
    const { order } = await placed();
    await shipping.createShipmentForOrder(order.id, tracking, 'staff-1');
    await fulfilment.markDelivered(order.id, 'staff-1');

    const records = await queries.getOrderRecords(order.id);
    expect((await orders.getOrder(order.id)).status).toBe('delivered');
    expect(records.shipments).toMatchObject([{ awb: 'AWB123', status: 'delivered' }]);
    expect(records.shipments[0]!.deliveredAt).toBeInstanceOf(Date);
    expect(await events(order.id)).toEqual(
      expect.arrayContaining(['Order placed', 'Being packed', 'Tracking added: Delhivery AWB123']),
    );
    await expect(fulfilment.cancelOrder(order.id, { reason: 'x', actorId: 'a' })).rejects.toThrow(
      'can no longer be cancelled',
    );
    await expect(shipping.createShipmentForOrder(order.id, tracking, 'a')).rejects.toThrow(
      'confirmed orders',
    );
  });

  it('cancels an unpaid COD order, restocking without a refund', async () => {
    const { order, product } = await placed(2, 5);
    await fulfilment.cancelOrder(order.id, { reason: 'Out of town', actorId: 'staff-1' });
    expect(await store.stockOf(product.variantId)).toBe(5);
    expect((await queries.getOrderRecords(order.id)).creditNotes).toEqual([]);
  });

  it('refunds a COD order in parts, with credit notes that reverse the invoiced tax', async () => {
    const { order } = await placed(2);
    await shipping.createShipmentForOrder(order.id, tracking, 'staff-1');
    await fulfilment.markDelivered(order.id, 'staff-1');
    await expect(refunds.refundOrder(order.id, { reason: 'x', utr: 'U1' })).rejects.toThrow(
      'no payment',
    );
    await fulfilment.markCodPaid(order.id, 'staff-1');

    await expect(refunds.refundOrder(order.id, { reason: 'x' })).rejects.toThrow('UTR');
    await expect(
      refunds.refundOrder(order.id, { amount: order.total + 1, reason: 'x', utr: 'U' }),
    ).rejects.toThrow('refund up to');
    await refunds.refundOrder(order.id, { amount: 30000, reason: 'Stain', utr: 'UTR1' });
    expect((await orders.getOrder(order.id)).paymentStatus).toBe('partially_refunded');
    await refunds.refundOrder(order.id, { reason: 'Rest', utr: 'UTR2' });

    const after = await orders.getOrder(order.id);
    expect(after).toMatchObject({ status: 'refunded', paymentStatus: 'refunded' });
    const { creditNotes } = await queries.getOrderRecords(order.id);
    expect(creditNotes.map((n) => n.number)).toEqual([
      expect.stringMatching(/^SNC\/\d\d-\d\d\/\d{6}$/),
      expect.stringMatching(/^SNC\//),
    ]);
    for (const note of creditNotes) expect(note.taxableValue + note.taxAmount).toBe(note.amount);
    const credited = creditNotes.reduce((s, n) => s + n.taxAmount, 0);
    expect(Math.abs(credited - order.taxTotal)).toBeLessThanOrEqual(2);
    // A credit note only opens under its own order.
    const { order: stranger } = await placed();
    expect(await queries.getCreditNote(stranger.id, creditNotes[0]!.id)).toBeNull();
  });

  it('lets buyers cancel only before the order is packed', async () => {
    const { order } = await placed();
    await fulfilment.startProcessing(order.id, 'staff-1');
    await expect(fulfilment.customerCancelOrder(order.id, 'customer')).rejects.toThrow(
      'can’t be cancelled',
    );
    const other = await placed();
    await fulfilment.customerCancelOrder(other.order.id, 'customer');
    expect((await orders.getOrder(other.order.id)).status).toBe('cancelled');
  });

  it('refunds an online payment through the gateway when a paid order is cancelled', async () => {
    const { order } = await paidOnline();
    gateway.refunds.length = 0;
    await fulfilment.cancelOrder(order.id, { reason: 'Damaged stock', actorId: 'admin-1' });

    expect(gateway.refunds).toEqual([
      expect.objectContaining({
        amount: order.total,
        idempotencyKey: `${order.orderNumber}-0-${order.total}`,
      }),
    ]);
    expect(await orders.getOrder(order.id)).toMatchObject({ paymentStatus: 'refunded' });
    expect((await queries.getOrderRecords(order.id)).creditNotes).toHaveLength(1);
  });

  it('refunds a payment that arrives after cancellation, without a credit note', async () => {
    const product = await store.product();
    const order = await store.place([[product.variantId, 1]], { method: 'razorpay' });
    await checkout.cancelPendingOrder(order.id);
    await checkout.markPaymentSucceeded({
      provider: 'razorpay',
      providerRef: `${order.orderNumber}-rzp`,
      paymentId: 'pay_late',
    });
    expect((await orders.getOrder(order.id)).paymentStatus).toBe('refunded');
    expect((await queries.getOrderRecords(order.id)).creditNotes).toEqual([]);
  });

  it('finishes confirming when a payment event is retried', async () => {
    const product = await store.product();
    const order = await store.place([[product.variantId, 1]], { method: 'razorpay' });
    // As if the first delivery saved the payment and then crashed.
    await store.db
      .update(store.schema.payments)
      .set({ status: 'succeeded', providerPaymentId: 'pay_1' })
      .where(eq(store.schema.payments.orderId, order.id));
    await checkout.markPaymentSucceeded({
      provider: 'razorpay',
      providerRef: `${order.orderNumber}-rzp`,
      paymentId: 'pay_1',
    });
    expect(await orders.getOrder(order.id)).toMatchObject({
      status: 'confirmed',
      paymentStatus: 'paid',
    });
  });

  it('records a dashboard refund once', async () => {
    const { order } = await paidOnline();
    const refund = { refundRef: 'rfnd_dash', amount: 10000 };
    expect(await refunds.recordProviderRefund(order.id, refund)).toBe(true);
    expect(await refunds.recordProviderRefund(order.id, refund)).toBe(false);
    expect((await queries.getOrderRecords(order.id)).creditNotes).toHaveLength(1);
  });

  it('opens an order by lookup only with the matching email or mobile', async () => {
    const { order } = await placed();
    const found = async (contact: string) =>
      (await customer.findOrderForLookup(order.orderNumber.toLowerCase(), contact))?.id;
    expect(await found(store.email.toUpperCase())).toBe(order.id);
    expect(await found('+91 98765-43210')).toBe(order.id);
    expect(await found('other@example.com')).toBeUndefined();
    expect(await found('9000000000')).toBeUndefined();
  });

  it('filters the admin list by number, status and IST day', async () => {
    const { order } = await placed();
    await store.db
      .update(store.schema.orders)
      .set({ placedAt: new Date('2026-03-31T19:00:00Z') }) // 1 April in IST
      .where(eq(store.schema.orders.id, order.id));
    const params = { q: order.orderNumber, page: 1, pageSize: 10, sort: 'placedAt', dir: 'desc' };
    const list = async (from: string, to: string) =>
      (await queries.listOrders({ ...params } as never, { from, to, status: 'confirmed' })).total;
    expect(await list('2026-04-01', '2026-04-01')).toBe(1);
    expect(await list('2026-03-31', '2026-03-31')).toBe(0);
  });
});
