import { z } from 'zod';
import { checkDayOrder, dayFieldSchema } from '@/lib/schedule';
import { uuidSchema } from '@/lib/validation';
import { COUPON_SCOPES, COUPON_TYPES } from './labels';

export const couponCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{3,30}$/, 'Use 3–30 letters, numbers, - or _');

export const applyCouponSchema = z.object({
  code: z.string().trim().toUpperCase().min(1, 'Enter a code').max(30, 'Enter a code'),
});

const paise = z.number().int().positive('Enter an amount above zero').nullable();
const limit = z.number().int().positive('Use a number above zero').nullable();

const couponFields = z.object({
  code: couponCodeSchema,
  description: z.string().trim().max(200, 'Use at most 200 characters'),
  type: z.enum(COUPON_TYPES),
  /** Percent, or paise for an amount; ignored for free shipping. */
  value: z.number().int().nonnegative().nullable(),
  minSubtotal: paise,
  maxDiscount: paise,
  usageLimit: limit,
  usageLimitPerCustomer: limit,
  appliesTo: z.enum(COUPON_SCOPES),
  categoryIds: z.array(uuidSchema).max(200),
  startsOn: dayFieldSchema,
  endsOn: dayFieldSchema,
  isActive: z.boolean(),
});

function checkCouponFields(coupon: z.output<typeof couponFields>, ctx: z.RefinementCtx) {
  checkDayOrder(coupon, ctx);
  const issue = (path: string, message: string) =>
    ctx.addIssue({ code: 'custom', path: [path], message });
  const value = coupon.value ?? 0;
  if (coupon.type === 'percent' && (value < 1 || value > 100)) {
    issue('value', 'Enter a percentage from 1 to 100');
  }
  if (coupon.type === 'fixed' && value < 1) issue('value', 'Enter the amount off');
  if (coupon.appliesTo === 'categories' && coupon.categoryIds.length === 0) {
    issue('categoryIds', 'Choose at least one category');
  }
}

export const couponSchema = couponFields.superRefine(checkCouponFields);
export const couponUpdateSchema = couponFields
  .extend({ id: uuidSchema })
  .superRefine(checkCouponFields);

export type CouponFormValues = z.input<typeof couponSchema>;
export type CouponData = z.output<typeof couponSchema>;

export const couponIdSchema = z.object({ id: uuidSchema });
