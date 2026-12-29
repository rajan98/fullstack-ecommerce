/**
 * What shipping does when an order changes: books a courier for confirmed orders (if
 * autoCreateShipment) and cancels the booking of cancelled ones. Never throws.
 */
import 'server-only';
import { getShipping } from '@/adapters/shipping';
import { config } from '@/config';
import { runAfterResponse } from '@/lib/background';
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

export async function afterOrderStatusChange(orderId: string, to: OrderStatus) {
  try {
    if (!getShipping().automated) return;
    if (to === 'cancelled') await cancelOrderShipments(orderId);
    if (to === 'confirmed' && config.shipping.shiprocket.autoCreateShipment) {
      // Courier calls take seconds, so the buyer gets a response first.
      await runAfterResponse(() => autoBook(orderId));
    }
  } catch (error) {
    logger.error('Shipping follow-up failed', { orderId, to, error });
  }
}
