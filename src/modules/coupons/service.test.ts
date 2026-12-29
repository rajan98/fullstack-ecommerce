/** Coupon redemption against a real database (see tests/helpers/db.ts). */
import { eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDatabaseUrl } from '../../../tests/helpers/db';
import { createTestStore, type TestStore } from '../../../tests/helpers/store';

describe.skipIf(!testDatabaseUrl)('coupons at checkout', () => {
  let store: TestStore;
  let fulfilment: typeof import('@/modules/orders/fulfilment');
  let prefix: string;

  beforeAll(async () => {
    store = await createTestStore();
    fulfilment = await import('@/modules/orders/fulfilment');
    prefix = `T${store.run.toUpperCase()}`;
  }, 60_000);

  afterAll(async () => {
    await store.cleanup(); // Orders first: their redemptions reference the coupons.
    await store.db
      .delete(store.schema.coupons)
      .where(like(store.schema.coupons.code, `${prefix}%`));
  }, 60_000);

  async function coupon(
    suffix: string,
    {
      type = 'fixed' as 'fixed' | 'free_shipping',
      usageLimit = undefined as number | undefined,
      perCustomer = undefined as number | undefined,
    } = {},
  ) {
    const [row] = await store.db
      .insert(store.schema.coupons)
      .values({
        code: `${prefix}${suffix}`,
        type,
        value: type === 'fixed' ? 10000 : 0,
        usageLimit,
        usageLimitPerCustomer: perCustomer,
      })
      .returning();
    return row!;
  }

  const usedCount = async (id: string) =>
    (
      await store.db
        .select({ n: store.schema.coupons.usedCount })
        .from(store.schema.coupons)
        .where(eq(store.schema.coupons.id, id))
    )[0]!.n;

  it('never lets two orders take the last use', async () => {
    const last = await coupon('LAST', { usageLimit: 1 });
    const [a, b] = [await store.product(), await store.product()];
    const results = await Promise.allSettled([
      store.place([[a.variantId, 1]], { couponCode: last.code }),
      store.place([[b.variantId, 1]], { couponCode: last.code }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(results.find((r) => r.status === 'rejected')?.reason.message).toMatch(/fully used/);
    expect(await usedCount(last.id)).toBe(1);
  }, 60_000);

  it('stores the discount and gives the use back on cancel', async () => {
    const once = await coupon('ONCE', { perCustomer: 1 });
    const { variantId } = await store.product();
    const order = await store.place([[variantId, 1]], { couponCode: once.code });
    expect(order).toMatchObject({ couponCode: once.code, discountTotal: 10000 });
    // A guest's quote has no email yet, so placing the order is where the second use is refused.
    await expect(store.place([[variantId, 1]], { couponCode: once.code })).rejects.toThrow(
      /already used/,
    );
    await fulfilment.cancelOrder(order.id, { reason: 'Test', actorId: 'test' });
    expect(await usedCount(once.id)).toBe(0);
    await expect(store.place([[variantId, 1]], { couponCode: once.code })).resolves.toMatchObject({
      discountTotal: 10000,
    });
  }, 60_000);

  it('does not use up a code that saves nothing', async () => {
    const shipping = await coupon('SHIP', { usageLimit: 1, type: 'free_shipping' });
    const { variantId } = await store.product({ price: 200000 }); // Ships free already.
    const order = await store.place([[variantId, 1]], { couponCode: shipping.code });
    expect(order.couponCode).toBeNull();
    expect(await usedCount(shipping.id)).toBe(0);
  }, 60_000);
});
