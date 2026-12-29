/**
 * Order reads and status changes. Every status change goes through transition(), which handles
 * invoice numbering, stock, the cart, the timeline and emails.
 */
import 'server-only';
import { and, desc, eq, lt, sql } from 'drizzle-orm';
import { config } from '@/config';
import { ConflictError, NotFoundError } from '@/core/errors';
import { db, type Tx } from '@/db/client';
import { orderItems, orders, payments } from '@/db/schema';
import { nextDocumentNumber } from '@/lib/db-helpers';
import { removeOrderedItems } from '@/modules/cart/service';
import { announceRestock } from '@/modules/catalog/restock';
import { releaseStock } from '@/modules/catalog/stock';
import { releaseCoupon } from '@/modules/coupons/service';
import { addOrderEvent } from './events';
import { notifyStatusChange } from './notify';
import { canTransition, type OrderStatus, type PaymentStatus } from './state';

export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type OrderWithItems = Order & { items: OrderItem[] };

type TransitionOptions = {
  from?: OrderStatus;
  paymentStatus?: PaymentStatus;
  /** Who did it: a user id, "customer" for a guest, null for the system. */
  actorId?: string | null;
  message?: string;
  apply?: (tx: Tx, order: Order) => Promise<void>;
};

const STATUS_MESSAGES: Record<OrderStatus, string> = {
  pending_payment: 'Waiting for payment',
  confirmed: 'Order confirmed',
  processing: 'Being packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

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
 * Move an order to a new status and record it in the timeline. Returns false (and changes
 * nothing) when the order is already there, or isn't in `from` anymore, so repeated callbacks are
 * harmless. `apply` runs in the same transaction, for writes that must happen together.
 */
export async function transition(
  orderId: string,
  to: OrderStatus,
  {
    from,
    paymentStatus,
    actorId = null,
    message = STATUS_MESSAGES[to],
    apply,
  }: TransitionOptions = {},
): Promise<boolean> {
  const now = new Date();
  let restocked: string[] = [];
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
      restocked = lines.map((line) => line.variantId);
      // The buyer (and the code's limit) get the use back.
      if (order.couponCode) await releaseCoupon(tx, orderId);
    }
    await tx.update(orders).set(changes).where(eq(orders.id, orderId));
    await addOrderEvent(
      {
        orderId,
        type: 'status_changed',
        fromStatus: order.status,
        toStatus: to,
        message,
        actorId,
      },
      tx,
    );
    await apply?.(tx, order);
    return true;
  });

  // Emails go out after commit so a mail problem never undoes the order.
  if (changed) await notifyStatusChange(await getOrder(orderId), to);
  if (changed && (to === 'confirmed' || to === 'cancelled')) {
    // Imported on demand: the shipping module reads orders, so a static import would be a cycle.
    const { afterOrderStatusChange } = await import('@/modules/shipping/hooks');
    await afterOrderStatusChange(orderId, to);
  }
  await announceRestock(restocked);
  return changed;
}

/** "SN-000123" from the order number sequence. */
export async function nextOrderNumber(tx: Tx): Promise<string> {
  const [next] = await tx.execute<{ n: string }>(sql`select nextval('order_number_seq') as n`);
  return `${config.commerce.orderNumberPrefix}-${String(next!.n).padStart(6, '0')}`;
}
