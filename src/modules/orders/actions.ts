'use server';

/** Order actions: fulfilment for staff, refunds for admins, and buyer actions. */
import { refresh, updateTag } from 'next/cache';
import { ForbiddenError, NotFoundError } from '@/core/errors';
import type { Role } from '@/core/types';
import { defineAction } from '@/lib/action';
import { tags } from '@/lib/cache-tags';
import { hasRole } from '@/modules/auth/roles';
import { getCurrentCartId } from '@/modules/cart/identity';
import { createShipmentForOrder } from '@/modules/shipping/shipments';
import { canViewOrder, rememberOrder } from './access';
import { findOrderForLookup, reorder } from './customer';
import { GUEST_ACTOR } from './events';
import {
  addNote,
  cancelOrder,
  customerCancelOrder,
  markCodPaid,
  markDelivered,
  owesRefund,
  startProcessing,
} from './fulfilment';
import { refundOrder } from './refunds';
import {
  cancelSchema,
  lookupSchema,
  noteSchema,
  orderIdSchema,
  orderNumberSchema,
  refundSchema,
  trackingSchema,
} from './schemas';
import { findOrderByNumber, getOrder } from './service';

const STAFF: Role[] = ['staff', 'admin'];

const audit = (action: string, partial = false) => ({ action, entityType: 'order', partial });

export const startProcessingAction = defineAction(
  { schema: orderIdSchema, auth: STAFF, audit: audit('order.process') },
  async ({ orderId }, { user }) => {
    await startProcessing(orderId, user!.id);
    refresh();
  },
);

export const addTrackingAction = defineAction(
  { schema: trackingSchema, auth: STAFF, audit: audit('order.add_tracking') },
  async ({ orderId, ...tracking }, { user }) => {
    await createShipmentForOrder(orderId, tracking, user!.id);
    refresh();
  },
);

export const markDeliveredAction = defineAction(
  { schema: orderIdSchema, auth: STAFF, audit: audit('order.deliver') },
  async ({ orderId }, { user }) => {
    await markDelivered(orderId, user!.id);
    refresh();
  },
);

export const markCodPaidAction = defineAction(
  { schema: orderIdSchema, auth: STAFF, audit: audit('order.cod_paid') },
  async ({ orderId }, { user }) => {
    await markCodPaid(orderId, user!.id);
    refresh();
  },
);

export const addNoteAction = defineAction(
  { schema: noteSchema, auth: STAFF, audit: audit('order.note') },
  async ({ orderId, message }, { user }) => {
    await addNote(orderId, message, user!.id);
    refresh();
  },
);

export const adminCancelOrderAction = defineAction(
  { schema: cancelSchema, auth: STAFF, audit: audit('order.cancel', true) },
  async ({ orderId, reason }, { user }) => {
    const order = await getOrder(orderId);
    if (owesRefund(order) && !hasRole(user!, ['admin'])) {
      throw new ForbiddenError(
        'Only an admin can cancel a paid order, because it refunds the buyer',
      );
    }
    try {
      await cancelOrder(orderId, { reason, actorId: user!.id });
    } finally {
      updateTag(tags.catalog); // stock is back, even if the refund failed
    }
  },
);

export const refundOrderAction = defineAction(
  { schema: refundSchema, auth: ['admin'], audit: audit('order.refund') },
  async ({ orderId, ...input }, { user }) => {
    await refundOrder(orderId, { ...input, actorId: user!.id });
    refresh();
  },
);

// ── Buyers ───────────────────────────────────────────────────────────

async function viewableOrder(orderNumber: string) {
  const order = await findOrderByNumber(orderNumber);
  if (!order || !(await canViewOrder(order))) throw new NotFoundError('Order not found');
  return order;
}

export const cancelMyOrderAction = defineAction(
  { schema: orderNumberSchema, auth: 'public' },
  async ({ orderNumber }, { user }) => {
    const order = await viewableOrder(orderNumber);
    try {
      await customerCancelOrder(order.id, user?.id ?? GUEST_ACTOR);
    } finally {
      updateTag(tags.catalog);
    }
  },
);

export const reorderAction = defineAction(
  { schema: orderNumberSchema, auth: 'public' },
  async ({ orderNumber }) => {
    const order = await viewableOrder(orderNumber);
    const result = await reorder(order.id, await getCurrentCartId({ create: true }));
    refresh();
    return result;
  },
);

/** Open an order with its number and the email or mobile used (rate limited in Phase 12). */
export const lookupOrderAction = defineAction(
  { schema: lookupSchema, auth: 'public' },
  async ({ orderNumber, contact }) => {
    const order = await findOrderForLookup(orderNumber, contact);
    if (!order) throw new NotFoundError('We couldn’t find an order with those details');
    await rememberOrder(order.id);
    return { orderNumber: order.orderNumber };
  },
);
