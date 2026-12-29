/**
 * Order fixtures for integration tests: a test category, products, carts and placed orders.
 * Usage: const store = await createTestStore(); const order = await store.place([[v, 1]]);
 * afterAll(store.cleanup) deletes them and restores the invoice and credit note counters.
 */
import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import type { PaymentMethodId } from '@/config/schema';
import { withTestDb } from './db';

export async function createTestStore() {
  const [checkout, schemas, cart, orders, database, schema] = await withTestDb(() =>
    Promise.all([
      import('@/modules/checkout/service'),
      import('@/modules/checkout/schemas'),
      import('@/modules/cart/service'),
      import('@/modules/orders/service'),
      import('@/db/client'),
      import('@/db/schema'),
    ]),
  );
  const { db } = database;
  const run = randomUUID().slice(0, 8);
  const email = `buyer-${run}@example.com`;
  const productIds: string[] = [];
  const cartIds: string[] = [];
  const sequences = await db.select().from(schema.documentSequences);
  const [category] = await db
    .insert(schema.categories)
    .values({ name: 'Order test', slug: `orders-${run}` })
    .returning({ id: schema.categories.id });

  async function size(productId: string, label: string, stock: number, price: number) {
    const [row] = await db
      .insert(schema.productVariants)
      .values({
        productId,
        sku: `${run}-${productId.slice(0, 4)}-${label}`,
        title: label,
        optionValues: { Size: label },
        price,
        stock,
      })
      .returning({ id: schema.productVariants.id });
    return row!.id;
  }

  /** A new product with one size; returns ids of the product and variant. */
  async function product({ stock = 10, price = 50000, tags = [] as string[] } = {}) {
    const key = `${run}-${productIds.length}`;
    const [row] = await db
      .insert(schema.products)
      .values({
        name: `Tee ${key}`,
        slug: `tee-${key}`,
        categoryId: category!.id,
        productType: 'apparel',
        status: 'active',
        tags,
      })
      .returning({ id: schema.products.id });
    productIds.push(row!.id);
    return { id: row!.id, variantId: await size(row!.id, 'M', stock, price) };
  }

  async function stockOf(variantId: string) {
    const [row] = await db
      .select({ stock: schema.productVariants.stock })
      .from(schema.productVariants)
      .where(eq(schema.productVariants.id, variantId));
    return row!.stock;
  }

  /** Place an order from a new cart; COD orders come back confirmed. */
  async function place(
    lines: [variantId: string, quantity: number][],
    {
      method = 'cod' as PaymentMethodId,
      userId = null as string | null,
      couponCode = undefined as string | undefined,
    } = {},
  ) {
    const cartId = await cart.ensureCart({ userId: null, guestId: null });
    cartIds.push(cartId);
    for (const [variantId, quantity] of lines) await cart.addItem(cartId, variantId, quantity);
    const address = {
      fullName: 'Asha Rao',
      phone: '9876543210',
      line1: '1 MG Road',
      city: 'Bengaluru',
      stateCode: '29',
      postalCode: '560001',
      country: 'IN',
    };
    const quote = await checkout.getQuote(
      cartId,
      { stateCode: '29', pincode: '560001', paymentMethod: method },
      { userId, couponCode },
    );
    const placed = await checkout.placeOrder(
      schemas.checkoutSchema.parse({
        attemptId: randomUUID(),
        email,
        phone: '9876543210',
        shippingAddress: address,
        billingSameAsShipping: true,
        billingAddress: address,
        shippingMethodId: 'standard',
        paymentMethod: method,
        saveAddress: false,
        expectedTotal: quote.totals.total,
      }),
      { userId, cartId, couponCode },
    );
    return orders.getOrder(placed.id);
  }

  async function cleanup() {
    await db.delete(schema.orders).where(eq(schema.orders.email, email));
    await db.delete(schema.documentSequences);
    if (sequences.length) await db.insert(schema.documentSequences).values(sequences);
    if (cartIds.length) await db.delete(schema.carts).where(inArray(schema.carts.id, cartIds));
    if (productIds.length) {
      await db.delete(schema.products).where(inArray(schema.products.id, productIds));
    }
    await db.delete(schema.categories).where(eq(schema.categories.id, category!.id));
  }

  return { run, email, db, schema, product, size, stockOf, place, cleanup };
}

export type TestStore = Awaited<ReturnType<typeof createTestStore>>;
