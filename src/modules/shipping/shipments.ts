/**
 * Shipments of orders. Staff either type the tracking details of a parcel they sent themselves,
 * or (with a courier provider) book one, then schedule its pickup and print its label.
 */
import 'server-only';
import { and, count, desc, eq, inArray, ne, notExists, or, type SQL } from 'drizzle-orm';
import { getFlatShipping, getShipping } from '@/adapters/shipping';
import { config } from '@/config';
import { AppError, ConflictError, NotFoundError } from '@/core/errors';
import type { CreateShipmentInput, ShipmentRef, ShipmentStatus } from '@/core/ports/shipping';
import { db, type Tx } from '@/db/client';
import { orders, productVariants, shipments } from '@/db/schema';
import { formatDate } from '@/lib/datetime';
import { contains, paginate } from '@/lib/db-helpers';
import type { ListParams } from '@/lib/list-params';
import { logger } from '@/lib/logger';
import { notifyAdminsShipmentProblem } from '@/modules/notifications/send';
import { addOrderEvent } from '@/modules/orders/events';
import { startProcessing } from '@/modules/orders/fulfilment';
import { activeShipment } from '@/modules/orders/notify';
import { getOrder, transition, type OrderWithItems } from '@/modules/orders/service';
import { parcelFor } from './service';

export type Shipment = typeof shipments.$inferSelect;
export type TrackingDetails = { carrier: string; trackingNumber: string; trackingUrl?: string };

const BOOKABLE = ['confirmed', 'processing'];
const CANCELLABLE: ShipmentStatus[] = ['created', 'pickup_scheduled', 'exception'];

export const canCancelShipment = (s: Pick<Shipment, 'status' | 'shippedAt'>) =>
  !s.shippedAt && CANCELLABLE.includes(s.status as ShipmentStatus);

export const canSchedulePickup = (s: Pick<Shipment, 'status' | 'shippedAt'>) =>
  !s.shippedAt && (s.status === 'created' || s.status === 'exception');

const refOf = (s: Shipment): ShipmentRef => ({
  providerShipmentId: s.providerShipmentId,
  providerOrderId: s.providerOrderId ?? undefined,
  awb: s.awb,
});

async function orderParcel(order: OrderWithItems) {
  const ids = order.items.flatMap((item) => item.variantId ?? []);
  const variants = ids.length
    ? await db
        .select({ id: productVariants.id, weightGrams: productVariants.weightGrams })
        .from(productVariants)
        .where(inArray(productVariants.id, ids))
    : [];
  const weights = new Map(variants.map((v) => [v.id, v.weightGrams]));
  return parcelFor(
    order.items.map((item) => ({
      weightGrams: (item.variantId && weights.get(item.variantId)) || null,
      quantity: item.quantity,
    })),
  );
}

const isCashDue = (order: OrderWithItems) =>
  order.paymentProvider === 'cod' && order.paymentStatus !== 'paid';

async function shipmentInput(
  order: OrderWithItems,
  extra: Pick<CreateShipmentInput, 'reference' | 'courierId' | 'manual'>,
): Promise<CreateShipmentInput> {
  const cod = isCashDue(order);
  const itemsValue = order.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  return {
    ...extra,
    orderId: order.id,
    orderNumber: order.orderNumber,
    orderDate: order.placedAt,
    email: order.email,
    paymentMode: cod ? 'cod' : 'prepaid',
    codAmount: cod ? order.total : 0,
    // Exchange parcels are free, but still have a value.
    orderValue: order.total || itemsValue,
    shippingAddress: order.shippingAddress,
    items: order.items.map((item) => ({
      name: item.productName,
      sku: item.sku,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      hsn: item.hsnCode,
    })),
    parcel: await orderParcel(order),
  };
}

async function cancelRows(tx: Tx, orderId: string) {
  await tx
    .update(shipments)
    .set({ status: 'cancelled' })
    .where(and(eq(shipments.orderId, orderId), ne(shipments.status, 'cancelled')));
}

/**
 * Record a parcel staff sent themselves: a confirmed or processing order moves to "shipped", a
 * shipped one gets the new tracking details.
 */
export async function createShipmentForOrder(
  orderId: string,
  tracking: TrackingDetails,
  actorId: string,
) {
  const order = await getOrder(orderId);
  if (![...BOOKABLE, 'shipped'].includes(order.status)) {
    throw new ConflictError('Only confirmed orders can be shipped');
  }
  const current = await activeShipment(orderId);
  if (current && current.provider !== 'manual') {
    throw new ConflictError(
      order.status === 'shipped'
        ? 'The courier booked this parcel, so its tracking can’t be edited'
        : 'Cancel the courier booking first',
    );
  }
  const manual = getFlatShipping();
  const result = await manual.createShipment(
    await shipmentInput(order, { reference: order.orderNumber, manual: tracking }),
  );

  const save = async (tx: Tx) => {
    await cancelRows(tx, orderId);
    await tx.insert(shipments).values({
      orderId,
      provider: manual.id,
      providerShipmentId: result.providerShipmentId,
      carrier: result.courierName,
      awb: result.awb,
      trackingUrl: result.trackingUrl,
      status: 'in_transit',
      shippedAt: new Date(),
    });
    await addOrderEvent(
      {
        orderId,
        type: 'shipment',
        message: `${current ? 'Tracking updated' : 'Tracking added'}: ${result.courierName} ${result.awb}`,
        actorId,
      },
      tx,
    );
  };

  if (order.status === 'shipped') {
    await db.transaction(save);
    return;
  }
  if (order.status === 'confirmed') await startProcessing(orderId, actorId);
  await transition(orderId, 'shipped', { actorId, apply: save });
}

function assertBookable(order: Pick<OrderWithItems, 'status'>) {
  if (!BOOKABLE.includes(order.status)) {
    throw new ConflictError('Only confirmed orders can be booked with a courier');
  }
}

function courierService() {
  const shipping = getShipping();
  if (!shipping.automated) throw new ConflictError('No courier service is connected');
  return shipping;
}

async function ratesFor(order: OrderWithItems) {
  return courierService().getRates({
    deliveryPincode: order.shippingAddress.postalCode,
    parcel: await orderParcel(order),
    cod: isCashDue(order),
    declaredValue: order.total,
  });
}

/** Couriers that can take this order, preferred first. */
export async function getShipmentQuotes(orderId: string) {
  return ratesFor(await getOrder(orderId));
}

/**
 * The courier picked at checkout, if it can still take the order (quotes there are for prepaid
 * parcels, so it may not collect cash).
 */
async function checkoutCourier(order: OrderWithItems) {
  const { id } = order.shippingMethod;
  if (!/^\d+$/.test(id)) return undefined; // a flat method, not a courier quote
  return (await ratesFor(order)).some((rate) => rate.courierId === id) ? id : undefined;
}

/**
 * Book a courier for an order; it moves to "processing" and becomes "shipped" once the courier
 * picks it up. Failures are noted on the order. `courierId`: a quote's id, null for the
 * preferred courier, or omitted to honour the checkout choice. `actorId` is null when automatic.
 */
export async function bookShipment(
  orderId: string,
  { courierId }: { courierId?: string | null },
  actorId: string | null,
) {
  const shipping = courierService();
  const order = await getOrder(orderId);
  assertBookable(order);
  const earlier = await db.select().from(shipments).where(eq(shipments.orderId, orderId));
  if (earlier.some((s) => s.status !== 'cancelled')) {
    throw new ConflictError('This order already has a shipment');
  }
  // A cancelled booking can't be reused by the courier, so the next one gets a new reference.
  const attempts = earlier.filter((s) => s.provider === shipping.id).length;
  const reference = attempts ? `${order.orderNumber}-${attempts + 1}` : order.orderNumber;

  let result;
  try {
    const courier = courierId === undefined ? await checkoutCourier(order) : courierId;
    result = await shipping.createShipment(
      await shipmentInput(order, { reference, courierId: courier ?? undefined }),
    );
  } catch (error) {
    const reason = error instanceof AppError ? error.message : 'Unexpected error';
    await addOrderEvent({
      orderId,
      type: 'note', // staff only: the buyer's timeline hides notes
      message: `Courier booking failed: ${reason}`,
      actorId,
    });
    throw error;
  }

  const shipmentId = await db.transaction(async (tx) => {
    const [current] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');
    const [active] = await tx
      .select({ id: shipments.id })
      .from(shipments)
      .where(and(eq(shipments.orderId, orderId), ne(shipments.status, 'cancelled')));
    if (!current || !BOOKABLE.includes(current.status) || active) return null;
    const [row] = await tx
      .insert(shipments)
      .values({
        orderId,
        provider: shipping.id,
        providerShipmentId: result.providerShipmentId,
        providerOrderId: result.providerOrderId,
        carrier: result.courierName,
        awb: result.awb,
        trackingUrl: result.trackingUrl,
      })
      .returning({ id: shipments.id });
    await addOrderEvent(
      {
        orderId,
        type: 'shipment',
        message: `Courier booked: ${result.courierName} ${result.awb}`,
        actorId,
      },
      tx,
    );
    return row!.id;
  });
  if (!shipmentId) {
    // Cancelled or booked by someone else meanwhile: undo this booking unless it is that one.
    const active = await activeShipment(orderId);
    if (active?.awb !== result.awb) await shipping.cancelShipment(result);
    throw new ConflictError('The order changed while booking. Reload and check it.');
  }

  if (order.status === 'confirmed') await startProcessing(orderId, actorId);
  if (config.shipping.shiprocket.autoSchedulePickup) {
    await schedulePickup(shipmentId, actorId).catch(async (error: unknown) => {
      logger.error('Automatic pickup request failed', { order: order.orderNumber, error });
      await addOrderEvent({
        orderId,
        type: 'note',
        message: `Pickup request failed: ${error instanceof Error ? error.message : error}`,
        actorId,
      });
    });
  }
}

/** A shipment booked through the connected courier service. */
async function courierShipment(shipmentId: string) {
  const [shipment] = await db
    .select()
    .from(shipments)
    .where(and(eq(shipments.id, shipmentId), eq(shipments.provider, courierService().id)));
  if (!shipment) throw new NotFoundError('Shipment not found');
  return shipment;
}

export async function schedulePickup(shipmentId: string, actorId: string | null) {
  const shipment = await courierShipment(shipmentId);
  if (!canSchedulePickup(shipment)) {
    throw new ConflictError('A pickup can’t be scheduled for this shipment');
  }
  const retry = shipment.status === 'exception';
  const { scheduledAt } = await courierService().schedulePickup(refOf(shipment), retry);
  await db.transaction(async (tx) => {
    await tx
      .update(shipments)
      .set({ status: 'pickup_scheduled', pickupScheduledAt: scheduledAt })
      .where(
        and(eq(shipments.id, shipmentId), inArray(shipments.status, ['created', 'exception'])),
      );
    await addOrderEvent(
      {
        orderId: shipment.orderId,
        type: 'shipment',
        message: scheduledAt
          ? `Pickup scheduled for ${formatDate(scheduledAt)}`
          : 'Pickup requested',
        actorId,
      },
      tx,
    );
  });
}

/** Cancel a booking before the courier picks it up; the order stays open. */
export async function cancelShipment(shipmentId: string, actorId: string | null) {
  const shipment = await courierShipment(shipmentId);
  if (!canCancelShipment(shipment)) {
    throw new ConflictError('The courier already has this parcel, or it was cancelled');
  }
  await courierService().cancelShipment(refOf(shipment));
  await db.transaction(async (tx) => {
    await tx.update(shipments).set({ status: 'cancelled' }).where(eq(shipments.id, shipmentId));
    await addOrderEvent(
      {
        orderId: shipment.orderId,
        type: 'note',
        message: `Courier booking cancelled: ${shipment.carrier} ${shipment.awb}`,
        actorId,
      },
      tx,
    );
  });
}

/** Called after an order is cancelled; problems are noted on the order for staff. */
export async function cancelOrderShipments(orderId: string) {
  const shipping = getShipping();
  const rows = await db
    .select()
    .from(shipments)
    .where(
      and(
        eq(shipments.orderId, orderId),
        eq(shipments.provider, shipping.id),
        ne(shipments.status, 'cancelled'),
      ),
    );
  for (const shipment of rows) {
    try {
      await shipping.cancelShipment(refOf(shipment));
      await db.update(shipments).set({ status: 'cancelled' }).where(eq(shipments.id, shipment.id));
    } catch (error) {
      logger.error('Could not cancel a courier booking', { awb: shipment.awb, error });
      const message = `Cancel ${shipment.carrier} ${shipment.awb} in the courier panel`;
      await addOrderEvent({ orderId, type: 'note', message });
      await notifyAdminsShipmentProblem(await getOrder(orderId), message);
    }
  }
}

/** One PDF with the labels of the chosen shipments. */
export async function getLabelUrl(shipmentIds: string[]) {
  const shipping = courierService();
  const rows = shipmentIds.length
    ? await db
        .select()
        .from(shipments)
        .where(
          and(
            inArray(shipments.id, shipmentIds),
            eq(shipments.provider, shipping.id),
            ne(shipments.status, 'cancelled'),
          ),
        )
    : [];
  if (rows.length === 0) throw new NotFoundError('No booked shipments were selected');
  return shipping.getLabelUrl(rows.map(refOf));
}

export async function listShipments(
  params: ListParams<'createdAt' | 'updatedAt'>,
  { status }: { status?: ShipmentStatus } = {},
) {
  const search: SQL | undefined = params.q
    ? or(contains(orders.orderNumber, params.q), contains(shipments.awb, params.q))
    : undefined;
  const where = and(search, status ? eq(shipments.status, status) : undefined);
  const column = shipments[params.sort];
  return paginate(
    params,
    (limit, offset) =>
      db
        .select({ shipment: shipments, orderNumber: orders.orderNumber })
        .from(shipments)
        .innerJoin(orders, eq(orders.id, shipments.orderId))
        .where(where)
        .orderBy(params.dir === 'asc' ? column : desc(column))
        .limit(limit)
        .offset(offset),
    async () =>
      (
        await db
          .select({ n: count() })
          .from(shipments)
          .innerJoin(orders, eq(orders.id, shipments.orderId))
          .where(where)
      )[0]!.n,
  );
}

/** Confirmed orders that still need a courier, oldest first. */
export async function listOrdersAwaitingCourier(limit = 20) {
  return db
    .select({ id: orders.id, orderNumber: orders.orderNumber })
    .from(orders)
    .where(
      and(
        inArray(orders.status, ['confirmed', 'processing']),
        notExists(
          db
            .select({ id: shipments.id })
            .from(shipments)
            .where(and(eq(shipments.orderId, orders.id), ne(shipments.status, 'cancelled'))),
        ),
      ),
    )
    .orderBy(orders.placedAt)
    .limit(limit);
}
