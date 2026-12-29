/** Buyer emails for order changes; each one sent is noted in the timeline. */
import 'server-only';
import { and, desc, eq, ne } from 'drizzle-orm';
import { db } from '@/db/client';
import { shipments } from '@/db/schema';
import {
  notifyAdminsNewOrder,
  sendOrderCancelled,
  sendOrderConfirmation,
  sendOrderDelivered,
  sendOrderShipped,
} from '@/modules/notifications/send';
import { addOrderEvent } from './events';
import type { OrderWithItems } from './service';
import type { OrderStatus } from './state';

/** The shipment on its way (the newest one that wasn't replaced). */
export async function activeShipment(orderId: string) {
  const [shipment] = await db
    .select()
    .from(shipments)
    .where(and(eq(shipments.orderId, orderId), ne(shipments.status, 'cancelled')))
    .orderBy(desc(shipments.createdAt))
    .limit(1);
  return shipment ?? null;
}

export async function logEmail(
  order: { id: string; email: string },
  kind: string,
  sent: Promise<boolean>,
) {
  if (await sent) {
    await addOrderEvent({
      orderId: order.id,
      type: 'email',
      message: `Sent the ${kind} email to ${order.email}`,
    });
  }
}

export async function notifyStatusChange(order: OrderWithItems, to: OrderStatus) {
  switch (to) {
    case 'confirmed':
      await Promise.all([
        logEmail(order, 'confirmation', sendOrderConfirmation(order)),
        notifyAdminsNewOrder(order),
      ]);
      break;
    case 'shipped': {
      const shipment = await activeShipment(order.id);
      if (shipment) await logEmail(order, 'shipped', sendOrderShipped(order, shipment));
      break;
    }
    case 'delivered':
      await logEmail(order, 'delivered', sendOrderDelivered(order));
      break;
    case 'cancelled':
      // Orders never confirmed (expired or abandoned payments) don't need an email.
      if (order.invoiceNumber || order.paymentProvider === 'exchange') {
        await logEmail(order, 'cancellation', sendOrderCancelled(order));
      }
      break;
  }
}
