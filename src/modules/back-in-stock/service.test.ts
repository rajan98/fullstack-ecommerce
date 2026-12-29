import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { testDatabaseUrl } from '../../../tests/helpers/db';
import { createTestStore, type TestStore } from '../../../tests/helpers/store';

const sendBackInStock = vi.hoisted(() => vi.fn(async () => true));
vi.mock('@/modules/notifications/send', () => ({ sendBackInStock }));

describe.skipIf(!testDatabaseUrl)('back in stock', { timeout: 180_000 }, () => {
  let store: TestStore;
  let backInStock: typeof import('./service');
  let catalog: typeof import('@/modules/catalog/service');

  beforeAll(async () => {
    store = await createTestStore();
    [backInStock, catalog] = await Promise.all([
      import('./service'),
      import('@/modules/catalog/service'),
    ]);
  });

  afterAll(async () => {
    await store.cleanup(); // requests go with their variants
  });

  const restock = (variantId: string) =>
    catalog.adjustStock({ variantId, delta: 3, reason: 'restock', note: '' }, 'staff-1');

  it('emails each person waiting exactly once when stock returns', async () => {
    const product = await store.product({ stock: 0 });
    for (const email of ['a@example.com', 'b@example.com', 'a@example.com']) {
      await backInStock.requestBackInStock({ variantId: product.variantId, email }, null);
    }
    expect(await backInStock.countPendingByVariant([product.variantId])).toEqual(
      new Map([[product.variantId, 2]]),
    );

    sendBackInStock.mockClear();
    // Two restocks at once must not email twice.
    await Promise.all([restock(product.variantId), restock(product.variantId)]);
    await restock(product.variantId);

    expect(sendBackInStock).toHaveBeenCalledTimes(2);
    expect(sendBackInStock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'a@example.com',
        details: 'M',
        url: expect.stringContaining('/products/'),
      }),
    );
  });

  it('refuses requests for items in stock and retries failed emails', async () => {
    const product = await store.product({ stock: 0 });
    const request = { variantId: product.variantId, email: 'c@example.com' };
    await backInStock.requestBackInStock(request, null);

    expect(await backInStock.notifyRestocked([product.variantId])).toBe(0); // still sold out

    await store.db
      .update(store.schema.productVariants)
      .set({ stock: 2 })
      .where(eq(store.schema.productVariants.id, product.variantId));
    await expect(backInStock.requestBackInStock(request, null)).rejects.toThrow('back in stock');

    sendBackInStock.mockResolvedValueOnce(false);
    expect(await backInStock.notifyRestocked([product.variantId])).toBe(0);
    expect(await backInStock.notifyRestocked([product.variantId])).toBe(1);
  });
});
