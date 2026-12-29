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

const audit = (action: string) => ({ action, entityType: 'coupon' });

/** Public: guests check out too; the code is checked against their own cart. */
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

/** Public: only clears the caller's own cookie. */
export const removeCouponAction = defineAction(
  { schema: z.object({}), auth: 'public', feature: 'coupons' },
  async () => clearCouponCookie(),
);

export const createCouponAction = defineAction(
  { schema: couponSchema, auth: ['admin'], feature: 'coupons', audit: audit('coupon.create') },
  async (data) => {
    const id = await service.createCoupon(data);
    refresh();
    return { id };
  },
);

export const updateCouponAction = defineAction(
  {
    schema: couponUpdateSchema,
    auth: ['admin'],
    feature: 'coupons',
    audit: audit('coupon.update'),
  },
  async ({ id, ...data }) => {
    await service.updateCoupon(id, data);
    refresh();
    return { id };
  },
);

export const deleteCouponAction = defineAction(
  { schema: couponIdSchema, auth: ['admin'], feature: 'coupons', audit: audit('coupon.delete') },
  async ({ id }) => {
    await service.deleteCoupon(id);
    refresh();
  },
);
