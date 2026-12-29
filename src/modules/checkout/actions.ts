'use server';

/** Checkout mutations, open to guests; an order is only visible to its owner or placing browser. */
import { updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { NotFoundError } from '@/core/errors';
import { defineAction } from '@/lib/action';
import { tags } from '@/lib/cache-tags';
import { getCurrentCartId } from '@/modules/cart/identity';
import { canViewOrder, rememberOrder } from '@/modules/orders/access';
import { GUEST_ACTOR } from '@/modules/orders/events';
import { findOrderByNumber } from '@/modules/orders/service';
import { checkoutSchema, orderNumberSchema, quoteSchema } from './schemas';
import * as service from './service';

async function viewableOrder(orderNumber: string) {
  const order = await findOrderByNumber(orderNumber);
  if (!order || !(await canViewOrder(order))) throw new NotFoundError('Order not found');
  return order;
}

const orderPage = (orderNumber: string) =>
  `/checkout/success?order=${encodeURIComponent(orderNumber)}`;

export const previewCheckoutAction = defineAction(
  { schema: quoteSchema, auth: 'public' },
  // Each quote comes with a new attempt id, so a reused form never repeats an earlier order.
  async (selection) => ({
    ...(await service.getQuote(await getCurrentCartId(), selection)),
    attemptId: randomUUID(),
  }),
);

export const placeOrderAction = defineAction(
  { schema: checkoutSchema, auth: 'public' },
  async (data, { user }) => {
    const order = await service.placeOrder(data, {
      userId: user?.id ?? null,
      cartId: await getCurrentCartId(),
    });
    await rememberOrder(order.id);
    updateTag(tags.catalog);
    // Online payments open on the order page; COD orders are already confirmed.
    const pay = data.paymentMethod === 'cod' ? '' : '&pay=1';
    redirect(`${orderPage(order.orderNumber)}${pay}`);
  },
);

export const confirmRazorpayPaymentAction = defineAction(
  { schema: orderNumberSchema.extend({ payload: z.unknown() }), auth: 'public' },
  async ({ orderNumber, payload }) => {
    const order = await viewableOrder(orderNumber);
    await service.confirmRazorpayPayment(order.id, payload);
    redirect(orderPage(order.orderNumber));
  },
);

export const cancelOrderAction = defineAction(
  { schema: orderNumberSchema, auth: 'public' },
  async ({ orderNumber }, { user }) => {
    const order = await viewableOrder(orderNumber);
    await service.cancelPendingOrder(order.id, {
      message: 'Cancelled before payment',
      actorId: user?.id ?? GUEST_ACTOR,
    });
    updateTag(tags.catalog);
  },
);
