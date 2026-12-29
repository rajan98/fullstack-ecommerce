import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { testDatabaseUrl } from '../../../tests/helpers/db';
import { createTestStore, type TestStore } from '../../../tests/helpers/store';

vi.mock('@/modules/notifications/send', () => ({
  notifyAdminsNewOrder: vi.fn(),
  sendOrderConfirmation: vi.fn(async () => true),
}));

describe.skipIf(!testDatabaseUrl)('reviews', { timeout: 180_000 }, () => {
  let store: TestStore;
  let reviews: typeof import('./service');
  const userIds = [randomUUID(), randomUUID()];
  const [buyer, other] = userIds as [string, string];

  beforeAll(async () => {
    store = await createTestStore();
    reviews = await import('./service');
    await store.db.insert(store.schema.user).values(
      userIds.map((id, i) => ({
        id,
        name: i ? 'Ravi Kumar' : 'Asha Rao',
        email: `${id}@example.com`,
      })),
    );
  });

  afterAll(async () => {
    await store.db.delete(store.schema.user).where(inArray(store.schema.user.id, userIds));
    await store.cleanup();
  });

  async function ratingOf(productId: string) {
    const { products } = store.schema;
    const [row] = await store.db
      .select({ avg: products.ratingAvg, n: products.ratingCount, updatedAt: products.updatedAt })
      .from(products)
      .where(eq(products.id, productId));
    return row!;
  }

  const input = (productId: string, rating: number) => ({
    productId,
    rating,
    title: 'Good',
    body: 'Comfortable and well stitched.',
    fit: 'true_to_size' as const,
  });

  async function delivered(userId: string, variantId: string) {
    const order = await store.place([[variantId, 1]], { userId });
    await store.db
      .update(store.schema.orders)
      .set({ status: 'delivered' })
      .where(eq(store.schema.orders.id, order.id));
    return order;
  }

  it('lets only buyers of delivered products review, once', async () => {
    const product = await store.product();
    await expect(reviews.submitReview(buyer, input(product.id, 5))).rejects.toThrow('delivered');
    const order = await store.place([[product.variantId, 1]], { userId: buyer });
    expect(await reviews.getEligibility(buyer, product.id)).toEqual({ status: 'buy-first' });

    await store.db
      .update(store.schema.orders)
      .set({ status: 'delivered' })
      .where(eq(store.schema.orders.id, order.id));
    expect(await reviews.listProductsToReview(buyer, order.id)).toMatchObject([{ id: product.id }]);
    expect(await reviews.submitReview(buyer, input(product.id, 5))).toBe('pending');
    await expect(reviews.submitReview(buyer, input(product.id, 4))).rejects.toThrow(
      'already reviewed',
    );
    expect(await reviews.getEligibility(buyer, product.id)).toEqual({
      status: 'reviewed',
      review: 'pending',
    });
    expect(await reviews.listProductsToReview(buyer, order.id)).toEqual([]);
  });

  it('counts only approved reviews in the rating and fit summary', async () => {
    const product = await store.product();
    for (const [userId, rating] of [
      [buyer, 5],
      [other, 2],
    ] as const) {
      await delivered(userId, product.variantId);
      await reviews.submitReview(userId, input(product.id, rating));
    }
    const before = await ratingOf(product.id);
    expect(before).toMatchObject({ avg: 0, n: 0 });

    const rows = await store.db
      .select()
      .from(store.schema.reviews)
      .where(eq(store.schema.reviews.productId, product.id));
    for (const row of rows) await reviews.moderateReview(row.id, 'approved');

    const after = await ratingOf(product.id);
    expect(after).toMatchObject({ avg: 3.5, n: 2 });
    // The product form detects newer saves with updatedAt, so ratings must not touch it.
    expect(after.updatedAt).toEqual(before.updatedAt);
    const summary = await reviews.getReviewSummary(product.id);
    expect(summary).toMatchObject({
      count: 2,
      average: 3.5,
      fit: { value: 'true_to_size', percent: 100 },
    });
    const list = await reviews.listApprovedReviews(product.id, 1);
    expect(list.items.map((r) => r.author).sort()).toEqual(['Asha R.', 'Ravi K.']);

    await reviews.moderateReview(rows[0]!.id, 'rejected');
    expect((await ratingOf(product.id)).n).toBe(1);
    await reviews.deleteReview(rows[1]!.id);
    expect(await ratingOf(product.id)).toMatchObject({ avg: 0, n: 0 });
  });
});
