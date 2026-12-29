/**
 * Courier news → shipment and order status. Safe to repeat: the shipment row is locked, scans are
 * deduplicated, statuses only move forward and order changes are state-machine transitions.
 */
import 'server-only';
import { and, asc, desc, eq, inArray, isNull, lt, ne } from 'drizzle-orm';
import { getShipping } from '@/adapters/shipping';
import type { ShipmentStatus, TrackingUpdate } from '@/core/ports/shipping';
import { db } from '@/db/client';
import { orders, shipments } from '@/db/schema';
import { logger } from '@/lib/logger';
import { notifyAdminsShipmentProblem } from '@/modules/notifications/send';
import { addOrderEvent } from '@/modules/orders/events';
import { markDelivered, startProcessing } from '@/modules/orders/fulfilment';
import { getOrder, transition } from '@/modules/orders/service';
import { mergeEvents, nextStatus, ON_ITS_WAY, SHIPMENT_LABELS, TRACKABLE } from './status';

const STALE_AFTER_MS = 6 * 3_600_000;

/** An order follows its parcel: picked up → shipped, delivered → delivered. */
async function updateOrder(orderId: string, status: ShipmentStatus, deliveredAt: Date | null) {
  if (!ON_ITS_WAY.includes(status)) return;
  const order = await getOrder(orderId);
  if (order.status === 'confirmed') await startProcessing(orderId, null);
  if (order.status === 'confirmed' || order.status === 'processing') {
    await transition(orderId, 'shipped');
  }
  if (status === 'delivered' && (await getOrder(orderId)).status === 'shipped') {
    await markDelivered(orderId, null, deliveredAt ?? new Date());
  }
}

/** Returns "ignored" for unknown or cancelled shipments. */
export async function applyTrackingUpdate(update: TrackingUpdate): Promise<'applied' | 'ignored'> {
  const provider = getShipping().id;
  const applied = await db.transaction(async (tx) => {
    const [shipment] = await tx
      .select()
      .from(shipments)
      .where(and(eq(shipments.provider, provider), eq(shipments.awb, update.awb)))
      .orderBy(desc(shipments.createdAt))
      .limit(1)
      .for('update');
    if (!shipment || shipment.status === 'cancelled') return null;

    const status = nextStatus(shipment.status as ShipmentStatus, update.status);
    const trackingEvents = mergeEvents(shipment.trackingEvents, update.events);
    const latest = trackingEvents.at(-1)?.at;
    const now = latest ? new Date(latest) : new Date();
    const deliveredAt = shipment.deliveredAt ?? (status === 'delivered' ? now : null);
    await tx
      .update(shipments)
      .set({
        status,
        trackingEvents,
        shippedAt: shipment.shippedAt ?? (ON_ITS_WAY.includes(status) ? now : null),
        deliveredAt,
        updatedAt: new Date(),
      })
      .where(eq(shipments.id, shipment.id));

    const changed = status !== shipment.status;
    const message = `${shipment.carrier}: ${SHIPMENT_LABELS[status]}`;
    if (changed) {
      await addOrderEvent({ orderId: shipment.orderId, type: 'shipment', message }, tx);
    }
    return { orderId: shipment.orderId, awb: shipment.awb, status, changed, deliveredAt, message };
  });
  if (!applied) return 'ignored';

  await updateOrder(applied.orderId, applied.status, applied.deliveredAt);
  if (applied.changed && applied.status === 'rto') {
    await notifyAdminsShipmentProblem(
      await getOrder(applied.orderId),
      `The parcel is coming back (${applied.message}, ${applied.awb})`,
    );
  }
  return 'applied';
}

/** Ask the courier about shipments with no news for a while (in case a webhook was missed). */
export async function syncShipments({ limit = 50, now = new Date() } = {}) {
  const result = { checked: 0, failed: 0 };
  const shipping = getShipping();
  if (!shipping.automated) return result;
  const stale = await db
    .select({ id: shipments.id, awb: shipments.awb })
    .from(shipments)
    .innerJoin(orders, eq(orders.id, shipments.orderId))
    .where(
      and(
        eq(shipments.provider, shipping.id),
        inArray(shipments.status, TRACKABLE),
        lt(shipments.updatedAt, new Date(now.getTime() - STALE_AFTER_MS)),
        ne(orders.status, 'cancelled'),
        isNull(shipments.deliveredAt),
      ),
    )
    .orderBy(asc(shipments.updatedAt))
    .limit(limit);

  for (const shipment of stale) {
    result.checked++;
    try {
      const update = await shipping.track(shipment.awb);
      if (update) await applyTrackingUpdate(update);
    } catch (error) {
      result.failed++;
      logger.error('Tracking lookup failed', { awb: shipment.awb, error });
    }
    // Move to the back of the queue, whatever happened.
    await db.update(shipments).set({ updatedAt: now }).where(eq(shipments.id, shipment.id));
  }
  return result;
}
