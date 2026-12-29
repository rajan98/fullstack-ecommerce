/** Courier flows against the database, with a fake provider standing in for Shiprocket. */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { testDatabaseUrl } from '../../../tests/helpers/db';
import { createTestStore, type TestStore } from '../../../tests/helpers/store';
import type { CreateShipmentInput, RateQuote, TrackingUpdate } from '@/core/ports/shipping';

const courier = vi.hoisted(() => ({
  id: 'shiprocket',
  automated: true,
  checkServiceability: vi.fn(async () => ({ serviceable: true, codAvailable: true, etaDays: 3 })),
  getRates: vi.fn(async (): Promise<RateQuote[]> => []),
  createShipment: vi.fn(async (input: CreateShipmentInput) => ({
    providerShipmentId: `s-${input.reference}`,
    providerOrderId: '99',
    awb: `AWB-${input.reference}`,
    courierName: 'Delhivery',
  })),
  schedulePickup: vi.fn(async () => ({ scheduledAt: new Date('2026-12-30T04:30:00Z') })),
  getLabelUrl: vi.fn(),
  track: vi.fn(async (): Promise<TrackingUpdate | null> => null),
  parseWebhook: vi.fn(),
  cancelShipment: vi.fn(async () => {}),
}));
const emails = vi.hoisted(() => ({
  notifyAdminsNewOrder: vi.fn(),
  notifyAdminsShipmentProblem: vi.fn(),
  sendOrderConfirmation: vi.fn(async () => true),
  sendOrderShipped: vi.fn(async () => true),
  sendOrderDelivered: vi.fn(async () => true),
  sendOrderCancelled: vi.fn(async () => true),
  sendRefundProcessed: vi.fn(async () => true),
  sendReturnUpdate: vi.fn(async () => true),
}));

vi.mock('@/modules/notifications/send', () => emails);
vi.mock('@/adapters/shipping', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/adapters/shipping')>()),
  getShipping: () => courier,
}));
vi.mock('@/config', async () => {
  const { makeConfig } = await import('../../../tests/helpers/config');
  return {
    config: makeConfig({
      shipping: { shiprocket: { autoCreateShipment: true, autoSchedulePickup: true } },
    }),
  };
});

describe.skipIf(!testDatabaseUrl)('courier shipments', { timeout: 180_000 }, () => {
  let store: TestStore;
  let shipments: typeof import('./shipments');
  let tracking: typeof import('./tracking');
  let delivery: typeof import('./service');
  let orders: typeof import('@/modules/orders/service');
  let fulfilment: typeof import('@/modules/orders/fulfilment');
  let queries: typeof import('@/modules/orders/queries');

  beforeAll(async () => {
    store = await createTestStore();
    [shipments, tracking, delivery, orders, fulfilment, queries] = await Promise.all([
      import('./shipments'),
      import('./tracking'),
      import('./service'),
      import('@/modules/orders/service'),
      import('@/modules/orders/fulfilment'),
      import('@/modules/orders/queries'),
    ]);
  });

  afterAll(async () => {
    await store.cleanup();
  });

  async function placed() {
    const product = await store.product();
    return store.place([[product.variantId, 2]]);
  }

  const shipmentsOf = async (id: string) => (await queries.getOrderRecords(id)).shipments;
  const events = async (id: string) => (await queries.getOrderEvents(id)).map((e) => e.message);
  const scan = (status: TrackingUpdate['status'], at: string): TrackingUpdate => ({
    awb: '',
    status,
    events: [{ at, status: status!, message: status! }],
  });

  it('books a courier and pickup when an order is confirmed', async () => {
    const order = await placed();
    expect((await orders.getOrder(order.id)).status).toBe('processing');
    expect(courier.createShipment).toHaveBeenLastCalledWith(
      expect.objectContaining({
        reference: order.orderNumber,
        paymentMode: 'cod',
        codAmount: order.total,
        orderValue: order.total,
        parcel: expect.objectContaining({ weightGrams: 1000 }),
      }),
    );
    expect(await shipmentsOf(order.id)).toMatchObject([
      { awb: `AWB-${order.orderNumber}`, status: 'pickup_scheduled', shippedAt: null },
    ]);
  });

  it('moves the order along with the courier, once per update', async () => {
    const order = await placed();
    const awb = `AWB-${order.orderNumber}`;
    const inTransit = { ...scan('in_transit', '2026-12-30T05:00:00.000Z'), awb };
    emails.sendOrderShipped.mockClear();
    await tracking.applyTrackingUpdate(inTransit);
    await tracking.applyTrackingUpdate(inTransit);
    expect((await orders.getOrder(order.id)).status).toBe('shipped');
    expect(emails.sendOrderShipped).toHaveBeenCalledTimes(1);

    await tracking.applyTrackingUpdate({
      ...scan('delivered', '2026-12-31T06:00:00.000Z'),
      awb,
    });
    await tracking.applyTrackingUpdate(inTransit); // late duplicate
    const [shipment] = await shipmentsOf(order.id);
    expect((await orders.getOrder(order.id)).status).toBe('delivered');
    expect(shipment).toMatchObject({ status: 'delivered' });
    expect(shipment!.deliveredAt?.toISOString()).toBe('2026-12-31T06:00:00.000Z');
    expect(shipment!.trackingEvents).toHaveLength(2);
    expect((await events(order.id)).filter((m) => m === 'Delhivery: In transit')).toHaveLength(1);
    await expect(tracking.applyTrackingUpdate({ ...inTransit, awb: 'unknown' })).resolves.toBe(
      'ignored',
    );
  });

  it('cancels the booking with the order, and books again under a new reference', async () => {
    const order = await placed();
    courier.cancelShipment.mockClear();
    await fulfilment.cancelOrder(order.id, { reason: 'x', actorId: 'staff-1' });
    expect(courier.cancelShipment).toHaveBeenCalledWith(
      expect.objectContaining({ providerOrderId: '99' }),
    );
    expect(await shipmentsOf(order.id)).toMatchObject([{ status: 'cancelled' }]);

    const other = await placed();
    const [first] = await shipmentsOf(other.id);
    await shipments.cancelShipment(first!.id, 'staff-1');
    await shipments.bookShipment(other.id, {}, 'staff-1');
    expect(courier.createShipment).toHaveBeenLastCalledWith(
      expect.objectContaining({ reference: `${other.orderNumber}-2` }),
    );
    await expect(shipments.bookShipment(other.id, {}, 'staff-1')).rejects.toThrow(
      'already has a shipment',
    );
    await expect(
      shipments.createShipmentForOrder(
        other.id,
        { carrier: 'DTDC', trackingNumber: 'T1' },
        'staff-1',
      ),
    ).rejects.toThrow('Cancel the courier booking first');
  });

  it('keeps the order when booking fails and notes why', async () => {
    courier.createShipment.mockRejectedValueOnce(new Error('wallet empty'));
    const order = await placed();
    expect((await orders.getOrder(order.id)).status).toBe('confirmed');
    expect(await events(order.id)).toContain('Courier booking failed: Unexpected error');
    expect(emails.notifyAdminsShipmentProblem).toHaveBeenCalledWith(
      expect.objectContaining({ id: order.id }),
      'Courier booking failed: wallet empty',
    );
    expect((await shipments.listOrdersAwaitingCourier(100)).map((o) => o.id)).toContain(order.id);
  });

  it('asks the courier about shipments with no recent news', async () => {
    const order = await placed();
    const { db, schema } = store;
    await db
      .update(schema.shipments)
      .set({ updatedAt: new Date('2026-01-01') })
      .where(eq(schema.shipments.orderId, order.id));
    courier.track.mockResolvedValueOnce({
      ...scan('picked_up', '2026-12-30T05:00:00.000Z'),
      awb: `AWB-${order.orderNumber}`,
    });
    const result = await tracking.syncShipments({ limit: 1 });
    expect(result).toEqual({ checked: 1, failed: 0 });
    expect((await orders.getOrder(order.id)).status).toBe('shipped');
    const [shipment] = await shipmentsOf(order.id);
    expect(shipment!.updatedAt.getTime()).toBeGreaterThan(Date.now() - 60_000);
  });

  it('uses the checkout courier only if it can take the order', async () => {
    const order = await placed(); // booked automatically
    const [first] = await shipmentsOf(order.id);
    const { db, schema } = store;
    await db
      .update(schema.orders)
      .set({ shippingMethod: { id: '42', label: 'Delhivery', amount: 0 } })
      .where(eq(schema.orders.id, order.id));
    await shipments.cancelShipment(first!.id, 'staff-1');
    // The quoted courier can't collect cash, so it isn't in the COD quotes.
    courier.getRates.mockResolvedValueOnce([]);
    await shipments.bookShipment(order.id, {}, 'staff-1');
    expect(courier.createShipment).toHaveBeenLastCalledWith(
      expect.objectContaining({ courierId: undefined }),
    );
  });

  it('offers flat rates when the courier API is down', async () => {
    courier.checkServiceability.mockRejectedValueOnce(new Error('timeout'));
    const options = await delivery.getAvailableShippingMethods({
      pincode: '560001',
      parcel: delivery.parcelFor([{ weightGrams: null, quantity: 1 }]),
      declaredValue: 1000,
    });
    expect(options.serviceable).toBe(true);
    expect(options.options.map((o) => o.id)).toContain('standard');
  });
});
