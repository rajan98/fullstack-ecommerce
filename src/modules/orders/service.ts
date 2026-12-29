/**
 * Order reads and status changes. Every status change goes through transition(), which handles
 * invoice numbering, stock, the cart and emails.
 */
import 'server-only';
import { and, desc, eq, lt } from 'drizzle-orm';
import { ConflictError, NotFoundError } from '@/core/errors';
import { db } from '@/db/client';
import { orderItems, orders, payments } from '@/db/schema';
import { nextDocumentNumber } from '@/lib/db-helpers';
import { removeOrderedItems } from '@/modules/cart/service';
import { releaseStock } from '@/modules/catalog/stock';
import { sendOrderConfirmation, notifyAdminsNewOrder } from '@/modules/notifications/send';
import { canTransition, type OrderStatus, type PaymentStatus } from './state';

export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type OrderWithItems = Order & { items: OrderItem[] };

export async function getOrder(orderId: string): Promise<OrderWithItems> {
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, orderId),
    with: { items: true },
  });
  if (!order) throw new NotFoundError('Order not found');
  return order;
}

export async function findOrderByNumber(orderNumber: string): Promise<OrderWithItems | null> {
  const order = await db.query.orders.findFirst({
    where: eq(orders.orderNumber, orderNumber),
    with: { items: true },
  });
  return order ?? null;
}

/** The newest unpaid order made from a cart, if any. */
export async function findPendingOrderForCart(cartId: string) {
  const [order] = await db
    .select({ id: orders.id, orderNumber: orders.orderNumber })
    .from(orders)
    .where(and(eq(orders.cartId, cartId), eq(orders.status, 'pending_payment')))
    .orderBy(desc(orders.createdAt))
    .limit(1);
  return order ?? null;
}

export async function listExpiredOrderIds(limit: number, now = new Date()): Promise<string[]> {
  const rows = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.status, 'pending_payment'), lt(orders.expiresAt, now)))
    .limit(limit);
  return rows.map((row) => row.id);
}

/** The latest payment attempt of an order. */
export async function getLatestPayment(orderId: string) {
  const [payment] = await db
    .select()
    .from(payments)
    .where(eq(payments.orderId, orderId))
    .orderBy(desc(payments.createdAt))
    .limit(1);
  return payment ?? null;
}

/**
 * Move an order to a new status. Returns false (and changes nothing) when the order is already
 * there, or isn't in `from` anymore, so repeated callbacks are harmless.
 */
export async function transition(
  orderId: string,
  to: OrderStatus,
  { from, paymentStatus }: { from?: OrderStatus; paymentStatus?: PaymentStatus } = {},
): Promise<boolean> {
  const now = new Date();
  const changed = await db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');
    if (!order) throw new NotFoundError('Order not found');
    if (order.status === to || (from && order.status !== from)) return false;
    if (!canTransition(order.status, to)) {
      throw new ConflictError(`An order can't move from ${order.status} to ${to}`);
    }

    const items = await tx
      .select({ variantId: orderItems.variantId, quantity: orderItems.quantity })
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId));
    const lines = items.flatMap(({ variantId, quantity }) =>
      variantId ? [{ variantId, quantity }] : [],
    );

    const changes: Partial<typeof orders.$inferInsert> = { status: to, expiresAt: null };
    if (paymentStatus) changes.paymentStatus = paymentStatus;
    if (to === 'confirmed') {
      changes.invoiceNumber = await nextDocumentNumber(tx, 'invoice', now);
      changes.invoicedAt = now;
      if (order.cartId) await removeOrderedItems(tx, order.cartId, lines);
    }
    if (to === 'cancelled') {
      changes.cancelledAt = now;
      await releaseStock(tx, lines, orderId);
    }
    await tx.update(orders).set(changes).where(eq(orders.id, orderId));
    return true;
  });

  // Emails go out after commit so a mail problem never undoes the order.
  if (changed && to === 'confirmed') {
    const order = await getOrder(orderId);
    await Promise.all([sendOrderConfirmation(order), notifyAdminsNewOrder(order)]);
  }
  return changed;
}
