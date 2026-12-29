import { describe, expect, it } from 'vitest';
import { makeConfig } from '../../../tests/helpers/config';
import { allocateDiscount, calculateTotals, type PricingLine } from './pricing';

const config = makeConfig({
  tax: { gst: { gstin: '29AAPFU0939F1ZR' } },
  payments: { cod: { fee: 4000 } },
});

const line = (overrides: Partial<PricingLine> = {}): PricingLine => ({
  variantId: 'v1',
  unitPrice: 99900,
  mrp: 149900,
  quantity: 1,
  categoryId: 'shirts',
  taxClass: null,
  productType: 'apparel',
  hsnCode: null,
  ...overrides,
});

const lines = [
  line(),
  line({
    variantId: 'v2',
    unitPrice: 349900,
    mrp: 0,
    productType: 'footwear',
    categoryId: 'shoes',
  }),
  line({ variantId: 'v3', unitPrice: 33300, quantity: 3 }),
];

const totals = (overrides: Partial<Parameters<typeof calculateTotals>[0]> = {}) =>
  calculateTotals({
    lines,
    shipping: { amount: 4900, freeOver: 999900 },
    paymentMethod: 'cod',
    placeOfSupply: '29',
    config,
    ...overrides,
  });

describe('calculateTotals', () => {
  it('reconciles line, charge and tax totals to the paisa', () => {
    const t = totals();
    const parts = [...t.lines, t.shippingTax, t.codFeeTax];
    expect(t.total).toBe(parts.reduce((s, p) => s + p.lineTotal, 0));
    expect(t.total).toBe(t.subtotal - t.discountTotal + t.shippingTotal + t.codFee);
    expect(t.taxTotal).toBe(t.cgstTotal + t.sgstTotal);
    expect(t.igstTotal).toBe(0);
    expect(t).toMatchObject({ subtotal: 549700, mrpTotal: 949500, shippingTotal: 4900 });
  });

  it('charges IGST for another state', () => {
    const t = totals({ placeOfSupply: '27' });
    expect(t.cgstTotal + t.sgstTotal).toBe(0);
    expect(t.igstTotal).toBe(t.taxTotal);
    expect(t.total).toBe(totals().total);
  });

  it('adds tax on top with exclusive prices', () => {
    const exclusive = makeConfig({
      tax: { pricesIncludeTax: false, gst: { gstin: '29AAPFU0939F1ZR' } },
    });
    const t = totals({ config: exclusive });
    expect(t.total).toBe(t.subtotal + t.shippingTotal + t.codFee + t.taxTotal);
  });

  it('adds the COD fee only for COD', () => {
    expect(totals().codFee).toBe(4000);
    expect(totals({ paymentMethod: 'razorpay' }).codFee).toBe(0);
  });

  it('ships free once the discounted subtotal reaches the threshold', () => {
    const shipping = { amount: 4900, freeOver: 500000 };
    expect(totals({ shipping }).shippingTotal).toBe(0);
    const discount = { type: 'fixed' as const, value: 60000 };
    expect(totals({ shipping, discount }).shippingTotal).toBe(4900);
  });

  it('applies a capped percentage only to eligible categories', () => {
    const t = totals({
      discount: {
        type: 'percent',
        value: 50,
        maxDiscount: 90000,
        appliesToCategoryIds: ['shirts'],
      },
    });
    expect(t.discountTotal).toBe(90000);
    expect(t.lines.map((l) => l.discountAmount)).toEqual([45000, 0, 45000]);
  });

  it('never discounts more than the eligible items', () => {
    const t = totals({
      discount: { type: 'fixed', value: 10_000_000, appliesToCategoryIds: ['shoes'] },
    });
    expect(t.discountTotal).toBe(349900);
  });

  it('gives free shipping for a free-shipping coupon', () => {
    const t = totals({ discount: { type: 'free_shipping', value: 0 } });
    expect(t).toMatchObject({ shippingTotal: 0, discountTotal: 0 });
  });
});

describe('allocateDiscount', () => {
  it('sums exactly using the largest remainders', () => {
    expect(allocateDiscount(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocateDiscount(1000, [99900, 349900, 99900])).toEqual([182, 636, 182]);
    expect(allocateDiscount(50, [0, 10, 0])).toEqual([0, 50, 0]);
    expect(allocateDiscount(0, [10])).toEqual([0]);
  });
});
