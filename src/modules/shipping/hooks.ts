/**
 * What shipping does when an order changes: books a courier for confirmed orders (if
 * autoCreateShipment) and cancels the booking of cancelled ones. Never throws.
 */
import 'server-only';
import { after } from 'next/server';
import { getShipping } from '@/adapters/shipping';
import { config } from '@/config';
import { logger } from '@/lib/logger';
import { notifyAdminsShipmentProblem } from '@/modules/notifications/send';
import { getOrder } from '@/modules/orders/service';
import type { OrderStatus } from '@/modules/orders/state';
import { bookShipment, cancelOrderShipments } from './shipments';

async function autoBook(orderId: string) {
  try {
    await bookShipment(orderId, {}, null);
  } catch (error) {
    logger.error('Automatic courier booking failed', { orderId, error });
    const reason = error instanceof Error ? error.message : String(error);
    await notifyAdminsShipmentProblem(await getOrder(orderId), `Courier booking failed: ${reason}`);
  }
}

/** Courier calls take seconds, so they run after the buyer has had a response. */
async function inBackground(task: () => Promise<void>) {
  try {
    after(task);
  } catch {
    await task(); // outside a request, e.g. a script
  }
}

export async function afterOrderStatusChange(orderId: string, to: OrderStatus) {
  try {
    if (!getShipping().automated) return;
    if (to === 'cancelled') await cancelOrderShipments(orderId);
    if (to === 'confirmed' && config.shipping.shiprocket.autoCreateShipment) {
      await inBackground(() => autoBook(orderId));
    }
  } catch (error) {
    logger.error('Shipping follow-up failed', { orderId, to, error });
  }
}
