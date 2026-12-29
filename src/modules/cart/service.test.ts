import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDatabaseUrl, withTestDb } from '../../../tests/helpers/db';

describe.skipIf(!testDatabaseUrl)('cart service', { timeout: 60_000 }, () => {
  const run = randomUUID().slice(0, 8);
  const userId = `test-${run}`;
  const otherUserId = `test-other-${run}`;
  let cart: typeof import('./service');
  let database: typeof import('@/db/client');
  let schema: typeof import('@/db/schema');
  let categoryId: string;
  const productIds: string[] = [];
  const cartIds: string[] = [];

  /** A product with one color and sizes S (stock 2), M (stock 10) and L (sold out). */
  async function product(name: string, status: 'active' | 'draft' = 'active') {
    const { db } = database;
    const [row] = await db
      .insert(schema.products)
      .values({
        name,
        slug: `${name}-${run}`.toLowerCase(),
        categoryId,
        productType: 'apparel',
        status,
      })
      .returning({ id: schema.products.id });
    productIds.push(row!.id);
    const variants = await db
      .insert(schema.productVariants)
      .values(
        (
          [
            ['S', 2],
            ['M', 10],
            ['L', 0],
          ] as const
        ).map(([size, stock], position) => ({
          productId: row!.id,
          sku: `${name}-${size}-${run}`,
          title: `Navy / ${size}`,
          optionValues: { Color: 'Navy', Size: size },
          price: 50000,
          compareAtPrice: 80000,
          stock,
          position,
        })),
      )
      .returning({ id: schema.productVariants.id });
    const [s, m, l] = variants.map((v) => v.id);
    return { id: row!.id, s: s!, m: m!, l: l! };
  }

  async function newCart(user: string | null = null) {
    const id = await cart.ensureCart({ userId: user, guestId: null });
    cartIds.push(id);
    return id;
  }

  const lines = async (cartId: string) =>
    (await cart.getCartView(cartId)).lines.map((l) => [l.size, l.quantity]);

  beforeAll(async () => {
    [cart, database, schema] = await withTestDb(() =>
      Promise.all([import('./service'), import('@/db/client'), import('@/db/schema')]),
    );
    const { db } = database;
    await db
      .insert(schema.user)
      .values(
        [userId, otherUserId].map((id) => ({ id, name: 'Test', email: `${id}@example.com` })),
      );
    const [category] = await db
      .insert(schema.categories)
      .values({ name: 'Cart test', slug: `cart-${run}` })
      .returning({ id: schema.categories.id });
    categoryId = category!.id;
  });

  afterAll(async () => {
    const { db } = database;
    if (cartIds.length) await db.delete(schema.carts).where(inArray(schema.carts.id, cartIds));
    await db.delete(schema.products).where(inArray(schema.products.id, productIds));
    await db.delete(schema.categories).where(eq(schema.categories.id, categoryId));
    await db.delete(schema.user).where(inArray(schema.user.id, [userId, otherUserId]));
    await database.sqlClient.end();
  });

  it('adds the same variant once, incrementing up to the stock', async () => {
    const tee = await product('Tee');
    const id = await newCart();
    await cart.addItem(id, tee.s, 1);
    await cart.addItem(id, tee.s, 1);
    expect(await lines(id)).toEqual([['S', 2]]);
    await expect(cart.addItem(id, tee.s, 1)).rejects.toThrow(
      'Only 2 available (2 already in your cart)',
    );
    await expect(cart.addItem(id, tee.l, 1)).rejects.toThrow('sold out');
    const draft = await product('Draft', 'draft');
    await expect(cart.addItem(id, draft.m, 1)).rejects.toThrow('no longer available');

    const view = await cart.getCartView(id);
    expect(view).toMatchObject({ itemCount: 2, subtotal: 100000, savings: 60000 });
    expect(view.lines[0]!.sizes.map((s) => [s.size, s.available])).toEqual([
      ['S', true],
      ['M', true],
      ['L', false],
    ]);
  });

  it('only changes lines of its own cart', async () => {
    const shirt = await product('Shirt');
    const mine = await newCart();
    await cart.addItem(mine, shirt.m, 1);
    const [line] = (await cart.getCartView(mine)).lines;
    const other = await newCart();

    await expect(cart.updateQuantity(other, line!.id, 3)).rejects.toThrow('not found');
    await expect(cart.removeItem(other, line!.id)).rejects.toThrow('not found');
    await expect(cart.changeVariant(other, line!.id, shirt.s)).rejects.toThrow('not found');
    expect(await lines(mine)).toEqual([['M', 1]]);
    // A guest cookie holding a user's cart id opens nothing.
    const users = await newCart(userId);
    expect(await cart.findCart({ userId: null, guestId: users })).toBeNull();
  });

  it('changes size in place and merges with a matching line', async () => {
    const polo = await product('Polo');
    const jeans = await product('Jeans');
    const id = await newCart();
    await cart.addItem(id, polo.s, 2);
    await cart.addItem(id, polo.m, 1);
    const [small] = (await cart.getCartView(id)).lines;

    await expect(cart.changeVariant(id, small!.id, jeans.m)).rejects.toThrow('same product');
    await cart.changeVariant(id, small!.id, polo.m);
    expect(await lines(id)).toEqual([['M', 3]]);
    await cart.updateQuantity(id, (await cart.getCartView(id)).lines[0]!.id, 0);
    expect(await lines(id)).toEqual([]);
  });

  it('warns about price, stock and availability changes', async () => {
    const kurta = await product('Kurta');
    const top = await product('Top');
    const dress = await product('Dress');
    const id = await newCart();
    await cart.addItem(id, kurta.m, 3);
    await cart.addItem(id, top.m, 1);
    await cart.addItem(id, dress.m, 1);

    const { db } = database;
    await db
      .update(schema.productVariants)
      .set({ price: 55000, stock: 2 })
      .where(eq(schema.productVariants.id, kurta.m));
    await db
      .update(schema.productVariants)
      .set({ stock: 0 })
      .where(eq(schema.productVariants.id, top.m));
    await db
      .update(schema.products)
      .set({ status: 'archived' })
      .where(eq(schema.products.id, dress.id));

    const view = await cart.getCartView(id);
    expect(view.lines.map((l) => [l.available, l.quantity])).toEqual([
      [true, 2],
      [false, 1],
      [false, 1],
    ]);
    expect(view.subtotal).toBe(110000);
    expect(view.warnings).toEqual([
      expect.stringMatching(/^Only 2 of Kurta \(Navy \/ M\) left.*changed from ₹500\.00/),
      'Top (Navy / M) is sold out.',
      'Dress (Navy / M) is no longer available.',
    ]);
    await expect(cart.validateForCheckout(id)).rejects.toThrow('sold out');
  });

  it('builds later changes on the quantity shown after stock drops', async () => {
    const skirt = await product('Skirt');
    const id = await newCart();
    await cart.addItem(id, skirt.m, 5);
    const setStock = (variantId: string, stock: number) =>
      database.db
        .update(schema.productVariants)
        .set({ stock })
        .where(eq(schema.productVariants.id, variantId));
    await setStock(skirt.m, 3);
    await setStock(skirt.s, 10);

    await expect(cart.addItem(id, skirt.m, 1)).rejects.toThrow('(3 already in your cart)');
    const [line] = (await cart.getCartView(id)).lines;
    await cart.changeVariant(id, line!.id, skirt.s);
    expect(await lines(id)).toEqual([['S', 3]]);
  });

  it('merges the guest cart on sign-in, capped by stock', async () => {
    const hoodie = await product('Hoodie');
    const guest = await newCart();
    await cart.addItem(guest, hoodie.s, 2);
    await cart.addItem(guest, hoodie.m, 1);

    // No user cart yet: the guest cart becomes the user's.
    await cart.mergeCarts(guest, otherUserId);
    expect(await cart.findCart({ userId: otherUserId, guestId: null })).toBe(guest);

    const second = await newCart();
    await cart.addItem(second, hoodie.s, 1);
    await cart.addItem(second, hoodie.m, 4);
    await cart.mergeCarts(second, otherUserId);
    expect(await lines(guest)).toEqual([
      ['S', 2],
      ['M', 5],
    ]);
    expect(await cart.findCart({ userId: null, guestId: second })).toBeNull();
  });
});
