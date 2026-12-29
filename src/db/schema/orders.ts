/** Orders, payments, webhook events and document numbering (specs §7.2). */
import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgSequence,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
// Relative imports: drizzle-kit can't resolve "@/" aliases.
import { ORDER_STATUSES, PAYMENT_STATUSES } from '../../modules/orders/state';
import type { TaxAmounts } from '../../modules/tax/engine';
import { createdAt, id, money, timestamps } from '../columns';
import { user } from './auth';
import { carts } from './cart';
import { products, productVariants } from './catalog';

export const orderStatus = pgEnum('order_status', ORDER_STATUSES);
export const paymentStatus = pgEnum('payment_status', PAYMENT_STATUSES);
export const paymentRecordStatus = pgEnum('payment_record_status', [
  'pending',
  'succeeded',
  'failed',
  'refunded',
  'partially_refunded',
]);
export const documentKind = pgEnum('document_kind', ['invoice', 'credit_note']);

export const orderNumberSequence = pgSequence('order_number_seq');

/** Address as it was when the order was placed. */
export type OrderAddress = {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  stateCode: string;
  postalCode: string;
  country: string;
};

export type OrderShippingMethod = { id: string; label: string; amount: number; etaDays?: number };

const amount = (name: string) => money(name).notNull().default(0);

export const orders = pgTable(
  'orders',
  {
    id: id(),
    orderNumber: text('order_number').notNull().unique(),
    /** Sent by the checkout form so a double submit creates one order. */
    checkoutAttemptId: uuid('checkout_attempt_id').notNull().unique(),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    /** Cart the order came from; its items are removed once the order is confirmed. */
    cartId: uuid('cart_id').references(() => carts.id, { onDelete: 'set null' }),
    email: text('email').notNull(),
    phone: text('phone').notNull(),
    status: orderStatus('status').notNull().default('pending_payment'),
    paymentStatus: paymentStatus('payment_status').notNull().default('unpaid'),
    paymentProvider: text('payment_provider').notNull(),
    currency: text('currency').notNull(),
    subtotal: amount('subtotal'),
    discountTotal: amount('discount_total'),
    shippingTotal: amount('shipping_total'),
    codFee: amount('cod_fee'),
    taxTotal: amount('tax_total'),
    cgstTotal: amount('cgst_total'),
    sgstTotal: amount('sgst_total'),
    igstTotal: amount('igst_total'),
    total: amount('total'),
    pricesIncludeTax: boolean('prices_include_tax').notNull(),
    /** Tax on shipping and the COD fee, for invoices. */
    chargeTaxes: jsonb('charge_taxes')
      .$type<{ shipping: TaxAmounts; codFee: TaxAmounts }>()
      .notNull(),
    couponCode: text('coupon_code'),
    shippingAddress: jsonb('shipping_address').$type<OrderAddress>().notNull(),
    billingAddress: jsonb('billing_address').$type<OrderAddress>().notNull(),
    shippingMethod: jsonb('shipping_method').$type<OrderShippingMethod>().notNull(),
    placeOfSupply: text('place_of_supply').notNull(),
    sellerGstin: text('seller_gstin'),
    customerGstin: text('customer_gstin'),
    invoiceNumber: text('invoice_number').unique(),
    invoicedAt: timestamp('invoiced_at', { withTimezone: true }),
    customerNote: text('customer_note'),
    adminNote: text('admin_note'),
    /** Unpaid orders are cancelled after this time. */
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    placedAt: timestamp('placed_at', { withTimezone: true }).defaultNow().notNull(),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index('orders_user_idx').on(t.userId),
    index('orders_cart_idx').on(t.cartId),
    index('orders_email_idx').on(t.email),
    index('orders_phone_idx').on(t.phone),
    index('orders_status_idx').on(t.status),
    index('orders_created_idx').on(t.createdAt),
    index('orders_expiry_idx')
      .on(t.expiresAt)
      .where(sql`${t.status} = 'pending_payment'`),
  ],
).enableRLS();

export const orderItems = pgTable(
  'order_items',
  {
    id: id(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').references(() => products.id, { onDelete: 'set null' }),
    variantId: uuid('variant_id').references(() => productVariants.id, { onDelete: 'set null' }),
    productName: text('product_name').notNull(),
    variantTitle: text('variant_title').notNull(),
    color: text('color'),
    size: text('size'),
    sku: text('sku').notNull(),
    imageKey: text('image_key'),
    hsnCode: text('hsn_code'),
    mrp: amount('mrp'),
    unitPrice: amount('unit_price'),
    quantity: integer('quantity').notNull(),
    discountAmount: amount('discount_amount'),
    taxableValue: amount('taxable_value'),
    taxRateBps: integer('tax_rate_bps').notNull(),
    taxAmount: amount('tax_amount'),
    cgst: amount('cgst'),
    sgst: amount('sgst'),
    igst: amount('igst'),
    lineTotal: amount('line_total'),
    createdAt: createdAt(),
  },
  (t) => [
    index('order_items_order_idx').on(t.orderId),
    index('order_items_product_idx').on(t.productId),
    index('order_items_variant_idx').on(t.variantId),
  ],
).enableRLS();

export const payments = pgTable(
  'payments',
  {
    id: id(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    /** Gateway order id (e.g. Razorpay order_…). */
    providerRef: text('provider_ref'),
    providerPaymentId: text('provider_payment_id'),
    amount: amount('amount'),
    currency: text('currency').notNull(),
    status: paymentRecordStatus('status').notNull().default('pending'),
    refundedAmount: amount('refunded_amount'),
    raw: jsonb('raw'),
    ...timestamps,
  },
  (t) => [
    index('payments_order_idx').on(t.orderId),
    index('payments_provider_ref_idx').on(t.providerRef),
  ],
).enableRLS();

/** Processed webhook events; a replay of a processed event is a no-op. */
export const paymentEvents = pgTable('payment_events', {
  id: text('id').primaryKey(),
  provider: text('provider').notNull(),
  type: text('type').notNull(),
  receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
  /** Set once the event has been applied, so a failed attempt is retried on redelivery. */
  processedAt: timestamp('processed_at', { withTimezone: true }),
}).enableRLS();

/** Gap-free invoice and credit note numbers per financial year. */
export const documentSequences = pgTable(
  'document_sequences',
  {
    kind: documentKind('kind').notNull(),
    financialYear: text('financial_year').notNull(),
    lastNumber: integer('last_number').notNull(),
  },
  (t) => [primaryKey({ columns: [t.kind, t.financialYear] })],
).enableRLS();

export const ordersRelations = relations(orders, ({ many }) => ({
  items: many(orderItems),
  payments: many(payments),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  order: one(orders, { fields: [payments.orderId], references: [orders.id] }),
}));
