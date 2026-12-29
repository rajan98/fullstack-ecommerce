'use server';

/**
 * Checkout mutations, public so guests can buy; an order is only visible to its owner or placing
 * browser.
 */
import { updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { defineAction } from '@/lib/action';
import { tags } from '@/lib/cache-tags';
import { getCurrentCartId } from '@/modules/cart/identity';
import { rememberOrder, requireViewableOrder } from '@/modules/orders/access';
import { GUEST_ACTOR } from '@/modules/orders/events';
import { clearCouponCookie, readCouponCookie } from '@/modules/coupons/cookie';
import { checkoutSchema, orderNumberSchema, quoteSchema } from './schemas';
import * as service from './service';

const orderPage = (orderNumber: string) =>
  `/checkout/success?order=${encodeURIComponent(orderNumber)}`;

export const previewCheckoutAction = defineAction(
  { schema: quoteSchema, auth: 'public' },
  // Each quote comes with a new attempt id, so a reused form never repeats an earlier order.
  async (selection, { user }) => ({
    ...(await service.getQuote(await getCurrentCartId(), selection, {
      userId: user?.id ?? null,
      couponCode: await readCouponCookie(),
    })),
    attemptId: randomUUID(),
  }),
);

export const placeOrderAction = defineAction(
  { schema: checkoutSchema, auth: 'public', rateLimit: 'placeOrder' },
  async (data, { user }) => {
    const order = await service.placeOrder(data, {
      userId: user?.id ?? null,
      cartId: await getCurrentCartId(),
      couponCode: await readCouponCookie(),
    });
    await rememberOrder(order.id);
    updateTag(tags.catalog);
    // COD orders are already confirmed. Online payments open on the order page, and keep the
    // coupon in case the payment is abandoned.
    if (data.paymentMethod === 'cod') await clearCouponCookie();
    const pay = data.paymentMethod === 'cod' ? '' : '&pay=1';
    redirect(`${orderPage(order.orderNumber)}${pay}`);
  },
);

export const confirmRazorpayPaymentAction = defineAction(
  { schema: orderNumberSchema.extend({ payload: z.unknown() }), auth: 'public' },
  async ({ orderNumber, payload }) => {
    const order = await requireViewableOrder(orderNumber);
    await service.confirmRazorpayPayment(order.id, payload);
    await clearCouponCookie();
    redirect(orderPage(order.orderNumber));
  },
);

export const cancelOrderAction = defineAction(
  { schema: orderNumberSchema, auth: 'public' },
  async ({ orderNumber }, { user }) => {
    const order = await requireViewableOrder(orderNumber);
    await service.cancelPendingOrder(order.id, {
      message: 'Cancelled before payment',
      actorId: user?.id ?? GUEST_ACTOR,
    });
    updateTag(tags.catalog);
  },
);
