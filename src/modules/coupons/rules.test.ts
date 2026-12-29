import { describe, expect, it } from 'vitest';
import { calculateTotals, type PricingLine } from '@/modules/checkout/pricing';
import { makeConfig } from '../../../tests/helpers/config';
import { checkCoupon, type CouponTerms } from './rules';

const now = new Date('2026-12-15T12:00:00+05:30');

const coupon: CouponTerms = {
  type: 'percent',
  value: 20,
  minSubtotal: null,
  maxDiscount: null,
  usageLimit: null,
  usageLimitPerCustomer: null,
  usedCount: 0,
  appliesTo: 'all',
  categoryIds: [],
  startsAt: null,
  endsAt: null,
  isActive: true,
};

const line: PricingLine = {
  variantId: 'v1',
  unitPrice: 300000,
  mrp: 0,
  quantity: 1,
  categoryId: 'shirts',
  taxClass: null,
  productType: 'apparel',
  hsnCode: null,
};

const check = (terms: Partial<CouponTerms> | null, usedByBuyer = 0) =>
  checkCoupon(terms && { ...coupon, ...terms }, { lines: [line], usedByBuyer, now });

describe('checkCoupon', () => {
  it.each<[string, Partial<CouponTerms> | null, RegExp]>([
    ['an unknown code', null, /isn’t valid/],
    ['a code turned off', { isActive: false }, /no longer active/],
    ['a code before its start', { startsAt: new Date('2027-01-01') }, /can be used from/],
    ['an expired code', { endsAt: new Date('2026-12-01') }, /expired/],
    ['a fully used code', { usageLimit: 5, usedCount: 5 }, /fully used/],
    ['a cart below the minimum', { minSubtotal: 350000 }, /Add ₹500\.00 more/],
    ['other categories', { appliesTo: 'categories', categoryIds: ['shoes'] }, /doesn’t apply/],
  ])('rejects %s', (_, terms, message) => {
    expect(() => check(terms)).toThrow(message);
  });

  it('limits uses per buyer', () => {
    expect(() => check({ usageLimitPerCustomer: 1 }, 1)).toThrow(/already used/);
    expect(check({ usageLimitPerCustomer: 2 }, 1)).toMatchObject({ type: 'percent' });
  });

  it('scopes the discount to the chosen categories', () => {
    expect(check({ appliesTo: 'categories', categoryIds: ['shirts'] })).toMatchObject({
      appliesToCategoryIds: ['shirts'],
    });
    expect(check({ categoryIds: ['shoes'] })).toMatchObject({ appliesToCategoryIds: null });
  });

  it('charges GST at the slab of the discounted price', () => {
    const config = makeConfig({ tax: { gst: { gstin: '29AAPFU0939F1ZR' } } });
    const price = (discounted: boolean) =>
      calculateTotals({
        lines: [line],
        shipping: { amount: 0 },
        discount: discounted ? check({}) : undefined,
        paymentMethod: 'razorpay',
        placeOfSupply: '29',
        config,
      }).lines[0]!;
    expect(price(false).rateBps).toBe(1800);
    expect(price(true)).toMatchObject({ rateBps: 500, lineTotal: 240000 });
  });
});
