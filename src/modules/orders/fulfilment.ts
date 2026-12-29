/** Staff and buyer changes to placed orders (refunds are in refunds.ts). */
import 'server-only';
import { and, eq, ne } from 'drizzle-orm';
import { config } from '@/config';
import { AppError, ConflictError, NotFoundError } from '@/core/errors';
import { db } from '@/db/client';
import { orders, payments, shipments } from '@/db/schema';
import { logger } from '@/lib/logger';
import { addOrderEvent } from './events';
import { refundOrder } from './refunds';
import { getOrder, transition, type Order } from './service';
import { canTransition } from './state';

export async function startProcessing(orderId: string, actorId: string | null) {
  await transition(orderId, 'processing', { from: 'confirmed', actorId });
}

export async function markDelivered(
  orderId: string,
  actorId: string | null,
  deliveredAt = new Date(),
) {
  await transition(orderId, 'delivered', {
    actorId,
    apply: async (tx) => {
      // The return window starts now.
      await tx
        .update(shipments)
        .set({ status: 'delivered', deliveredAt })
        .where(and(eq(shipments.orderId, orderId), ne(shipments.status, 'cancelled')));
    },
  });
}

/** Record that the courier handed over the cash. */
export async function markCodPaid(orderId: string, actorId: string) {
  await db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');
    if (!order) throw new NotFoundError('Order not found');
    if (
      order.paymentProvider !== 'cod' ||
      order.paymentStatus !== 'pending' ||
      order.status === 'cancelled'
    ) {
      throw new ConflictError('This order has no cash payment to mark');
    }
    await tx.update(orders).set({ paymentStatus: 'paid' }).where(eq(orders.id, orderId));
    await tx.update(payments).set({ status: 'succeeded' }).where(eq(payments.orderId, orderId));
    await addOrderEvent(
      { orderId, type: 'payment', message: 'Cash on delivery collected', actorId },
      tx,
    );
  });
}

/** True when money was taken and not yet fully returned. */
export const owesRefund = (order: Pick<Order, 'paymentStatus' | 'total'>) =>
  order.total > 0 && ['paid', 'partially_refunded'].includes(order.paymentStatus);

/** Cancel and restock, refunding what was paid. */
export async function cancelOrder(
  orderId: string,
  { reason, actorId }: { reason: string; actorId: string },
) {
  const order = await getOrder(orderId);
  if (!canTransition(order.status, 'cancelled')) {
    throw new ConflictError('This order can no longer be cancelled');
  }
  await transition(orderId, 'cancelled', {
    from: order.status,
    actorId,
    message: `Cancelled: ${reason}`,
  });
  const cancelled = await getOrder(orderId);
  if (cancelled.status !== 'cancelled') {
    throw new ConflictError('The order changed while cancelling. Reload and try again.');
  }
  if (!owesRefund(cancelled)) return;
  try {
    await refundOrder(orderId, { reason: `Order cancelled: ${reason}`, actorId });
  } catch (error) {
    logger.error('Refund after cancellation failed', { order: order.orderNumber, error });
    throw new AppError(
      'REFUND_FAILED',
      'The order is cancelled, but the refund failed. Use Refund to try again.',
      502,
    );
  }
}

/** Buyers can cancel until the order is being packed. */
export const canCustomerCancel = (order: Pick<Order, 'status' | 'paymentProvider'>) =>
  config.commerce.allowCustomerCancel &&
  order.status === 'confirmed' &&
  order.paymentProvider !== 'exchange';

export async function customerCancelOrder(orderId: string, actorId: string) {
  const order = await getOrder(orderId);
  if (!canCustomerCancel(order)) {
    throw new ConflictError('This order can’t be cancelled any more. Contact us for help.');
  }
  await cancelOrder(orderId, { reason: 'Cancelled by the customer', actorId });
}

export async function addNote(orderId: string, message: string, actorId: string) {
  await addOrderEvent({ orderId, type: 'note', message, actorId });
}
