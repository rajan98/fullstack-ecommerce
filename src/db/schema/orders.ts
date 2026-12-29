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
import type { OrderAddress } from '../../core/types';
import { ORDER_STATUSES, PAYMENT_STATUSES } from '../../modules/orders/state';
import type { TaxAmounts } from '../../modules/tax/engine';
import { createdAt, id, money, timestamps } from '../columns';
import { user } from './auth';
import { carts } from './cart';
import { products, productVariants } from './catalog';

export type { OrderAddress };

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
export const orderEventType = pgEnum('order_event_type', [
  'status_changed',
  'payment',
  'shipment',
  'refund',
  'return',
  'note',
  'email',
]);

export const orderNumberSequence = pgSequence('order_number_seq');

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

/** Timeline of everything that happened to an order. */
export const orderEvents = pgTable(
  'order_events',
  {
    id: id(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    type: orderEventType('type').notNull(),
    fromStatus: orderStatus('from_status'),
    toStatus: orderStatus('to_status'),
    message: text('message').notNull(),
    /** User id, "customer" for a guest, or null for the system. */
    actorId: text('actor_id'),
    metadata: jsonb('metadata').$type<Record<string, string | number>>(),
    // clock_timestamp() keeps the order of events written in one transaction.
    createdAt: timestamp('created_at', { withTimezone: true })
      .default(sql`clock_timestamp()`)
      .notNull(),
  },
  (t) => [index('order_events_order_idx').on(t.orderId, t.createdAt)],
).enableRLS();

export type TrackingEvent = { at: string; status: string; location?: string; message: string };

export const shipments = pgTable(
  'shipments',
  {
    id: id(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    providerShipmentId: text('provider_shipment_id').notNull(),
    providerOrderId: text('provider_order_id'),
    carrier: text('carrier').notNull(),
    awb: text('awb').notNull(),
    trackingUrl: text('tracking_url'),
    labelKey: text('label_key'),
    /** ShipmentStatus of the shipping port. */
    status: text('status').notNull().default('created'),
    trackingEvents: jsonb('tracking_events').$type<TrackingEvent[]>().notNull().default([]),
    shippedAt: timestamp('shipped_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    raw: jsonb('raw'),
    ...timestamps,
  },
  (t) => [index('shipments_order_idx').on(t.orderId), index('shipments_awb_idx').on(t.awb)],
).enableRLS();

export type CreditNoteLine = {
  /** Order item id, "shipping" or "cod". */
  key?: string;
  /** Units refunded by item. */
  units?: number;
  description: string;
  hsnCode: string | null;
  quantity: number;
  rateBps: number;
  taxableValue: number;
  taxAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  lineTotal: number;
};

export const creditNotes = pgTable(
  'credit_notes',
  {
    id: id(),
    number: text('number').notNull().unique(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    returnRequestId: uuid('return_request_id'),
    amount: amount('amount'),
    taxableValue: amount('taxable_value'),
    taxAmount: amount('tax_amount'),
    cgst: amount('cgst'),
    sgst: amount('sgst'),
    igst: amount('igst'),
    /** Reversed lines, printed on the credit note. */
    lines: jsonb('lines').$type<CreditNoteLine[]>().notNull(),
    reason: text('reason').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('credit_notes_order_idx').on(t.orderId),
    index('credit_notes_return_idx').on(t.returnRequestId),
  ],
).enableRLS();

export const ordersRelations = relations(orders, ({ many }) => ({
  items: many(orderItems),
  payments: many(payments),
  events: many(orderEvents),
  shipments: many(shipments),
  creditNotes: many(creditNotes),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  order: one(orders, { fields: [payments.orderId], references: [orders.id] }),
}));

export const orderEventsRelations = relations(orderEvents, ({ one }) => ({
  order: one(orders, { fields: [orderEvents.orderId], references: [orders.id] }),
}));

export const shipmentsRelations = relations(shipments, ({ one }) => ({
  order: one(orders, { fields: [shipments.orderId], references: [orders.id] }),
}));

export const creditNotesRelations = relations(creditNotes, ({ one }) => ({
  order: one(orders, { fields: [creditNotes.orderId], references: [orders.id] }),
}));
