/** Coupon choices, shared by the schema, admin form and lists. */
export const COUPON_TYPES = ['percent', 'fixed', 'free_shipping'] as const;
export type CouponType = (typeof COUPON_TYPES)[number];

export const COUPON_SCOPES = ['all', 'categories'] as const;
export type CouponScope = (typeof COUPON_SCOPES)[number];

export const COUPON_TYPE_LABELS: Record<CouponType, string> = {
  percent: 'Percent off',
  fixed: 'Amount off',
  free_shipping: 'Free shipping',
};
