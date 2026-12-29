import { describe, expect, it } from 'vitest';
import { maxQuantity } from './limits';
import { addToCartSchema, updateCartItemSchema } from './schemas';
import { applyChange, summarize, type CartLineData } from './view';

const line = (id: string, overrides: Partial<CartLineData> = {}): CartLineData => ({
  id,
  variantId: `v-${id}`,
  slug: id,
  productName: id,
  brand: null,
  color: null,
  size: 'M',
  imageKey: null,
  imageUrl: null,
  unitPrice: 50000,
  mrp: 80000,
  quantity: 2,
  maxQuantity: 10,
  available: true,
  warning: null,
  sizes: [{ variantId: 'v-l', size: 'L', available: true }],
  ...overrides,
});

describe('cart totals', () => {
  const cart = summarize([
    line('a'),
    line('b', { mrp: null, quantity: 1 }),
    line('c', { available: false, warning: 'c is sold out.' }),
  ]);

  it('counts every unit but prices only what can be bought', () => {
    expect(cart).toMatchObject({
      itemCount: 5,
      subtotal: 150000,
      mrpTotal: 210000,
      savings: 60000,
      warnings: ['c is sold out.'],
    });
    expect(cart.lines[0]!.lineTotal).toBe(100000);
  });

  it('predicts quantity, remove and size changes for optimistic updates', () => {
    expect(applyChange(cart, { type: 'quantity', lineId: 'a', quantity: 3 }).subtotal).toBe(200000);
    expect(applyChange(cart, { type: 'remove', lineId: 'c' }).warnings).toEqual([]);
    expect(applyChange(cart, { type: 'size', lineId: 'a', variantId: 'v-l' }).lines[0]!.size).toBe(
      'L',
    );
  });
});

describe('cart rules', () => {
  const inventory = { trackStock: true, allowBackorder: false, lowStockThreshold: 5 };

  it('caps quantities by stock unless backorders are allowed', () => {
    expect(maxQuantity(-2, inventory)).toBe(0);
    expect(maxQuantity(500, inventory)).toBe(99);
    expect(maxQuantity(0, { ...inventory, allowBackorder: true })).toBe(99);
  });

  it('rejects invalid action input', () => {
    const id = '6f0c6a10-4a59-4a8e-9a51-1f4f4a1d2b3c';
    expect(addToCartSchema.safeParse({ variantId: id, quantity: 0 }).success).toBe(false);
    expect(addToCartSchema.safeParse({ variantId: 'x', quantity: 1 }).success).toBe(false);
    expect(updateCartItemSchema.safeParse({ lineId: id, quantity: 100 }).success).toBe(false);
    expect(updateCartItemSchema.safeParse({ lineId: id, quantity: 0 }).success).toBe(true);
  });
});
