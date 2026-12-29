import { randomUUID } from 'node:crypto';
import { eq, inArray, like } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { testDatabaseUrl, withTestDb } from '../../../tests/helpers/db';
import type { CreatePaymentInput } from '@/core/ports/payment';
import type { PaymentMethodId } from '@/config/schema';

const provider = vi.hoisted(() => ({ fails: false }));
const features = vi.hoisted(() => ({ guestCheckout: true }));

vi.mock('@/config/features', () => ({ isEnabled: () => features.guestCheckout }));

vi.mock('@/modules/notifications/send', () => ({
  sendOrderConfirmation: vi.fn(),
  notifyAdminsNewOrder: vi.fn(),
}));

// Razorpay is off in site.config.ts and needs keys, so a stand-in creates its payments.
vi.mock('@/adapters/payment', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/adapters/payment')>();
  const razorpay = {
    id: 'razorpay',
    createPayment: async (input: CreatePaymentInput) => {
      if (provider.fails) throw new Error('Gateway down');
      return { kind: 'client', providerRef: `${input.orderNumber}-rzp`, clientPayload: {} };
    },
  };
  return {
    getPayment: (id: PaymentMethodId) => (id === 'razorpay' ? razorpay : actual.getPayment(id)),
    getEnabledPayments: () => [
      { id: 'razorpay', label: 'Pay online' },
      { id: 'cod', label: 'Cash on Delivery' },
    ],
  };
});

describe.skipIf(!testDatabaseUrl)('checkout service', { timeout: 120_000 }, () => {
  const run = randomUUID().slice(0, 8);
  const email = `buyer-${run}@example.com`;
  let checkout: typeof import('./service');
  let schemas: typeof import('./schemas');
  let cart: typeof import('@/modules/cart/service');
  let orderService: typeof import('@/modules/orders/service');
  let helpers: typeof import('@/lib/db-helpers');
  let database: typeof import('@/db/client');
  let schema: typeof import('@/db/schema');
  let categoryId: string;
  let sequencesBefore: {
    kind: 'invoice' | 'credit_note';
    financialYear: string;
    lastNumber: number;
  }[];
  const productIds: string[] = [];
  const cartIds: string[] = [];

  async function variant(stock: number, price = 50000) {
    const { db } = database;
    const key = `${run}-${productIds.length}`;
    const [product] = await db
      .insert(schema.products)
      .values({
        name: `Tee ${key}`,
        slug: `tee-${key}`,
        categoryId,
        productType: 'apparel',
        status: 'active',
      })
      .returning({ id: schema.products.id });
    productIds.push(product!.id);
    const [row] = await db
      .insert(schema.productVariants)
      .values({ productId: product!.id, sku: `tee-${key}`, title: 'Default', price, stock })
      .returning({ id: schema.productVariants.id });
    return row!.id;
  }

  async function cartWith(variantId: string, quantity = 1) {
    const id = await cart.ensureCart({ userId: null, guestId: null });
    cartIds.push(id);
    await cart.addItem(id, variantId, quantity);
    return id;
  }

  const stockOf = async (variantId: string) => {
    const [row] = await database.db
      .select({ stock: schema.productVariants.stock })
      .from(schema.productVariants)
      .where(eq(schema.productVariants.id, variantId));
    return row!.stock;
  };

  async function data(cartId: string, paymentMethod: PaymentMethodId) {
    const quote = await checkout.getQuote(cartId, {
      stateCode: '29',
      pincode: '560001',
      paymentMethod,
    });
    const address = {
      fullName: 'Asha Rao',
      phone: '9876543210',
      line1: '1 MG Road',
      city: 'Bengaluru',
      stateCode: '29',
      postalCode: '560001',
      country: 'IN',
    };
    return schemas.checkoutSchema.parse({
      attemptId: randomUUID(),
      email,
      phone: '9876543210',
      shippingAddress: address,
      billingSameAsShipping: true,
      billingAddress: address,
      shippingMethodId: 'standard',
      paymentMethod,
      saveAddress: false,
      expectedTotal: quote.totals.total,
    });
  }

  const place = async (cartId: string, method: PaymentMethodId = 'cod') =>
    checkout.placeOrder(await data(cartId, method), { userId: null, cartId });

  const order = (id: string) => orderService.getOrder(id);

  beforeAll(async () => {
    [checkout, schemas, cart, orderService, helpers, database, schema] = await withTestDb(() =>
      Promise.all([
        import('./service'),
        import('./schemas'),
        import('@/modules/cart/service'),
        import('@/modules/orders/service'),
        import('@/lib/db-helpers'),
        import('@/db/client'),
        import('@/db/schema'),
      ]),
    );
    const { db } = database;
    sequencesBefore = await db.select().from(schema.documentSequences);
    const [category] = await db
      .insert(schema.categories)
      .values({ name: 'Checkout test', slug: `checkout-${run}` })
      .returning({ id: schema.categories.id });
    categoryId = category!.id;
  });

  beforeEach(() => {
    provider.fails = false;
    features.guestCheckout = true;
  });

  afterAll(async () => {
    const { db } = database;
    await db.delete(schema.orders).where(eq(schema.orders.email, email));
    await db.delete(schema.paymentEvents).where(like(schema.paymentEvents.id, `%${run}%`));
    // Put the invoice counters back so test orders leave no gap.
    await db.delete(schema.documentSequences);
    if (sequencesBefore.length) await db.insert(schema.documentSequences).values(sequencesBefore);
    await db.delete(schema.carts).where(inArray(schema.carts.id, cartIds));
    await db.delete(schema.products).where(inArray(schema.products.id, productIds));
    await db.delete(schema.categories).where(eq(schema.categories.id, categoryId));
  });

  it('places a COD order: confirmed, invoiced, stock taken and cart emptied', async () => {
    const v = await variant(5);
    const cartId = await cartWith(v, 2);
    const placed = await place(cartId);

    const result = await order(placed.id);
    expect(result).toMatchObject({
      status: 'confirmed',
      paymentStatus: 'pending',
      subtotal: 100000,
      shippingTotal: 0,
      total: 100000,
      placeOfSupply: '29',
    });
    expect(result.invoiceNumber).toMatch(/^SN\/\d\d-\d\d\/\d{6}$/);
    expect(result.items).toMatchObject([{ quantity: 2, unitPrice: 50000, hsnCode: '6109' }]);
    expect(await stockOf(v)).toBe(3);
    expect((await cart.getCartView(cartId)).lines).toEqual([]);
  });

  it('creates one order for a double submit', async () => {
    const cartId = await cartWith(await variant(5));
    const input = await data(cartId, 'cod');
    const first = await checkout.placeOrder(input, { userId: null, cartId });
    const second = await checkout.placeOrder(input, { userId: null, cartId });
    expect(second.orderNumber).toBe(first.orderNumber);
  });

  it('refuses a total that differs from the real one', async () => {
    const v = await variant(5);
    const cartId = await cartWith(v);
    const input = { ...(await data(cartId, 'cod')), expectedTotal: 1 };
    await expect(checkout.placeOrder(input, { userId: null, cartId })).rejects.toThrow(
      'Prices or charges changed',
    );
    expect(await stockOf(v)).toBe(5);
  });

  it('refuses COD above the configured maximum', async () => {
    const cartId = await cartWith(await variant(5, 600000));
    const quote = await checkout.getQuote(cartId, { pincode: '560001', paymentMethod: 'cod' });
    expect(quote.paymentMethods.find((m) => m.id === 'cod')?.disabledReason).toMatch('above');
    expect(quote.paymentMethod).toBe('razorpay');
    await expect(place(cartId)).rejects.toThrow('Cash on Delivery');
  });

  it('sells the last unit exactly once', async () => {
    const v = await variant(1);
    const carts = [await cartWith(v), await cartWith(v)];
    const results = await Promise.allSettled(carts.map((id) => place(id)));
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(await stockOf(v)).toBe(0);
  });

  it('cancels and restocks when the payment provider fails, and allows a retry', async () => {
    const v = await variant(3);
    const cartId = await cartWith(v);
    const input = await data(cartId, 'razorpay');
    const submit = () => checkout.placeOrder(input, { userId: null, cartId });
    provider.fails = true;
    await expect(submit()).rejects.toThrow('Gateway down');
    expect(await stockOf(v)).toBe(3);
    expect((await cart.getCartView(cartId)).lines).toHaveLength(1);
    expect(await orderService.findPendingOrderForCart(cartId)).toBeNull();

    provider.fails = false;
    const retried = await submit();
    expect((await order(retried.id)).status).toBe('pending_payment');
  });

  it('replaces an unpaid order from the same cart (second tab)', async () => {
    const v = await variant(1);
    const cartId = await cartWith(v);
    const [tabOne, tabTwo] = [await data(cartId, 'razorpay'), await data(cartId, 'razorpay')];
    const first = await checkout.placeOrder(tabOne, { userId: null, cartId });
    const second = await checkout.placeOrder(tabTwo, { userId: null, cartId });
    expect((await order(first.id)).status).toBe('cancelled');
    expect((await order(second.id)).status).toBe('pending_payment');
    expect(await stockOf(v)).toBe(0);
  });

  it('confirms a paid order once, however often the webhook arrives', async () => {
    const v = await variant(5);
    const cartId = await cartWith(v);
    const placed = await place(cartId, 'razorpay');
    expect((await cart.getCartView(cartId)).lines).toHaveLength(1);

    const event = {
      type: 'payment.succeeded' as const,
      eventId: `evt-${run}`,
      providerRef: `${placed.orderNumber}-rzp`,
      paymentId: 'pay_1',
      amount: (await order(placed.id)).total,
    };
    expect(await checkout.processPaymentEvent('razorpay', event)).toBe('processed');
    expect(await checkout.processPaymentEvent('razorpay', event)).toBe('duplicate');

    const paid = await order(placed.id);
    expect(paid).toMatchObject({ status: 'confirmed', paymentStatus: 'paid' });
    expect(await checkout.cancelPendingOrder(placed.id)).toBe(false);
    expect(await stockOf(v)).toBe(4);
    expect((await cart.getCartView(cartId)).lines).toEqual([]);
  });

  it('ignores a payment of the wrong amount', async () => {
    const cartId = await cartWith(await variant(5));
    const placed = await place(cartId, 'razorpay');
    await checkout.markPaymentSucceeded({
      provider: 'razorpay',
      providerRef: `${placed.orderNumber}-rzp`,
      paymentId: 'pay_2',
      amount: 1,
    });
    expect((await order(placed.id)).status).toBe('pending_payment');
  });

  it('blocks guests when guest checkout is off', async () => {
    const cartId = await cartWith(await variant(5));
    const input = await data(cartId, 'cod');
    features.guestCheckout = false;
    await expect(checkout.placeOrder(input, { userId: null, cartId })).rejects.toThrow('Sign in');
  });

  it('cancels expired orders and restocks', async () => {
    const v = await variant(2);
    const placed = await place(await cartWith(v), 'razorpay');
    await database.db
      .update(schema.orders)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(schema.orders.id, placed.id));
    expect(await checkout.expireOrders()).toBeGreaterThanOrEqual(1);
    expect((await order(placed.id)).status).toBe('cancelled');
    expect(await stockOf(v)).toBe(2);
  });

  it('numbers concurrent invoices without gaps, per financial year', async () => {
    const date = new Date('2099-06-01T00:00:00Z');
    const numbers = await Promise.all(
      Array.from({ length: 20 }, () =>
        database.db.transaction((tx) => helpers.nextDocumentNumber(tx, 'invoice', date)),
      ),
    );
    const expected = Array.from(
      { length: 20 },
      (_, i) => `SN/99-00/${String(i + 1).padStart(6, '0')}`,
    );
    expect(numbers.sort()).toEqual(expected);
  });
});
