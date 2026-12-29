/** Whether a coupon applies to a cart, and the discount it gives (pure). */
import { ValidationError } from '@/core/errors';
import { formatDate } from '@/lib/datetime';
import { formatMoney } from '@/lib/money';
import { isLive } from '@/lib/schedule';
import type { Discount, PricingLine } from '@/modules/checkout/pricing';
import type { CouponScope, CouponType } from './labels';

export type CouponTerms = {
  type: CouponType;
  value: number;
  minSubtotal: number | null;
  maxDiscount: number | null;
  usageLimit: number | null;
  usageLimitPerCustomer: number | null;
  usedCount: number;
  appliesTo: CouponScope;
  categoryIds: string[];
  startsAt: Date | null;
  endsAt: Date | null;
  isActive: boolean;
};

/** The buyer can't use this code; the message says why. */
export class CouponError extends ValidationError {}

export type CouponContext = {
  lines: Pick<PricingLine, 'categoryId' | 'unitPrice' | 'quantity'>[];
  /** Times this buyer already used the code. */
  usedByBuyer: number;
  now?: Date;
};

export function checkCoupon(
  coupon: CouponTerms | null,
  { lines, usedByBuyer, now = new Date() }: CouponContext,
): Discount {
  if (!coupon) throw new CouponError('This code isn’t valid');
  if (!coupon.isActive) throw new CouponError('This code is no longer active');
  if (!isLive(coupon, now)) {
    throw new CouponError(
      coupon.startsAt && now < coupon.startsAt
        ? `This code can be used from ${formatDate(coupon.startsAt)}`
        : 'This code has expired',
    );
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    throw new CouponError('This code has been fully used');
  }
  if (coupon.usageLimitPerCustomer !== null && usedByBuyer >= coupon.usageLimitPerCustomer) {
    throw new CouponError('You have already used this code');
  }
  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  if (coupon.minSubtotal !== null && subtotal < coupon.minSubtotal) {
    throw new CouponError(
      `Add ${formatMoney(coupon.minSubtotal - subtotal)} more to use this code`,
    );
  }
  const scoped = coupon.appliesTo === 'categories' ? coupon.categoryIds : null;
  if (scoped && !lines.some((l) => l.categoryId !== null && scoped.includes(l.categoryId))) {
    throw new CouponError('This code doesn’t apply to anything in your cart');
  }
  return {
    type: coupon.type,
    value: coupon.value,
    maxDiscount: coupon.maxDiscount,
    appliesToCategoryIds: scoped,
  };
}
