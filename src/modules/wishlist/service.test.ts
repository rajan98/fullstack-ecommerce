import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDatabaseUrl } from '../../../tests/helpers/db';
import { createTestStore, type TestStore } from '../../../tests/helpers/store';

describe.skipIf(!testDatabaseUrl)('wishlist', { timeout: 180_000 }, () => {
  let store: TestStore;
  let wishlist: typeof import('./service');
  let cart: typeof import('@/modules/cart/service');
  const userId = randomUUID();

  beforeAll(async () => {
    store = await createTestStore();
    [wishlist, cart] = await Promise.all([import('./service'), import('@/modules/cart/service')]);
    await store.db
      .insert(store.schema.user)
      .values({ id: userId, name: 'Wish', email: `${userId}@example.com` });
  });

  afterAll(async () => {
    await store.db.delete(store.schema.carts).where(eq(store.schema.carts.userId, userId));
    await store.db.delete(store.schema.user).where(eq(store.schema.user.id, userId));
    await store.cleanup();
  });

  it('saves and unsaves a product', async () => {
    const product = await store.product();
    expect(await wishlist.toggleWishlist(userId, product.id)).toBe(true);
    expect(await wishlist.getWishlistIds(userId)).toContain(product.id);
    expect(await wishlist.toggleWishlist(userId, product.id)).toBe(false);
    expect(await wishlist.getWishlistIds(userId)).not.toContain(product.id);
  });

  it('moves a product to the cart, asking for a size when there is a choice', async () => {
    const product = await store.product();
    const large = await store.size(product.id, 'L', 0, 50_000);
    await wishlist.toggleWishlist(userId, product.id);

    const [entry] = await wishlist.listWishlist(userId);
    expect(entry).toMatchObject({ needsChoice: true, card: { quickAddVariantId: null } });
    expect(entry!.options.map((o) => o.id)).toEqual([product.variantId]); // sold-out L is left out

    const cartId = await cart.ensureCart({ userId, guestId: null });
    const move = (variantId?: string) =>
      wishlist.moveToCart(userId, cartId, { productId: product.id, variantId });
    await expect(move()).rejects.toThrow('Choose a size');
    await expect(move(large)).rejects.toThrow('sold out');
    expect(await wishlist.getWishlistIds(userId)).toContain(product.id);

    await move(product.variantId);
    expect(await wishlist.getWishlistIds(userId)).not.toContain(product.id);
    expect((await cart.getCartView(cartId)).itemCount).toBe(1);
  });
});
