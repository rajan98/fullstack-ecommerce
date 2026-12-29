'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { ValidationError } from '@/core/errors';
import { defineAction } from '@/lib/action';
import { getCurrentCartId } from '@/modules/cart/identity';
import { getQuote } from '@/modules/checkout/service';
import { clearCouponCookie, saveCouponCookie } from './cookie';
import { applyCouponSchema, couponIdSchema, couponSchema, couponUpdateSchema } from './schemas';
import * as service from './service';

export const applyCouponAction = defineAction(
  { schema: applyCouponSchema, auth: 'public', feature: 'coupons' },
  async ({ code }, { user }) => {
    const quote = await getQuote(
      await getCurrentCartId(),
      {},
      {
        userId: user?.id ?? null,
        couponCode: code,
      },
    );
    if (quote.coupon?.error) throw new ValidationError(quote.coupon.error);
    await saveCouponCookie(code);
  },
);

export const removeCouponAction = defineAction(
  { schema: z.object({}), auth: 'public', feature: 'coupons' },
  async () => clearCouponCookie(),
);

export const createCouponAction = defineAction(
  { schema: couponSchema, auth: ['admin'], feature: 'coupons' },
  async (data) => {
    const id = await service.createCoupon(data);
    refresh();
    return { id };
  },
);

export const updateCouponAction = defineAction(
  { schema: couponUpdateSchema, auth: ['admin'], feature: 'coupons' },
  async ({ id, ...data }) => {
    await service.updateCoupon(id, data);
    refresh();
    return { id };
  },
);

export const deleteCouponAction = defineAction(
  { schema: couponIdSchema, auth: ['admin'], feature: 'coupons' },
  async ({ id }) => {
    await service.deleteCoupon(id);
    refresh();
  },
);
