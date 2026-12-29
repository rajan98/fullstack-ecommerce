/** Return and exchange requests (specs §7.2, §12.1). Always migrated; used when features.returns. */
import { relations, sql } from 'drizzle-orm';
import { index, integer, pgEnum, pgTable, text, uuid } from 'drizzle-orm/pg-core';
// Relative imports: drizzle-kit can't resolve "@/" aliases.
import { RETURN_STATUSES, RETURN_TYPES } from '../../modules/returns/state';
import { id, money, timestamps } from '../columns';
import { user } from './auth';
import { productVariants } from './catalog';
import { orderItems, orders } from './orders';

export const returnType = pgEnum('return_type', RETURN_TYPES);
export const returnStatus = pgEnum('return_status', RETURN_STATUSES);
export const refundMethod = pgEnum('refund_method', ['original', 'bank', 'store_credit']);

export const returnRequests = pgTable(
  'return_requests',
  {
    id: id(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    type: returnType('type').notNull(),
    status: returnStatus('status').notNull().default('requested'),
    reason: text('reason').notNull(),
    comment: text('comment'),
    adminNote: text('admin_note'),
    /** Private storage keys of the buyer's photos. */
    imageKeys: text('image_keys')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    refundAmount: money('refund_amount'),
    refundMethod: refundMethod('refund_method'),
    /** Zero-value order that sends the exchanged items. */
    replacementOrderId: uuid('replacement_order_id').references(() => orders.id, {
      onDelete: 'set null',
    }),
    ...timestamps,
  },
  (t) => [
    index('return_requests_order_idx').on(t.orderId),
    index('return_requests_user_idx').on(t.userId),
    index('return_requests_status_idx').on(t.status),
    index('return_requests_replacement_idx').on(t.replacementOrderId),
  ],
).enableRLS();

export const returnItems = pgTable(
  'return_items',
  {
    id: id(),
    returnRequestId: uuid('return_request_id')
      .notNull()
      .references(() => returnRequests.id, { onDelete: 'cascade' }),
    orderItemId: uuid('order_item_id')
      .notNull()
      .references(() => orderItems.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull(),
    exchangeVariantId: uuid('exchange_variant_id').references(() => productVariants.id, {
      onDelete: 'set null',
    }),
  },
  (t) => [
    index('return_items_request_idx').on(t.returnRequestId),
    index('return_items_order_item_idx').on(t.orderItemId),
    index('return_items_variant_idx').on(t.exchangeVariantId),
  ],
).enableRLS();

export const returnRequestsRelations = relations(returnRequests, ({ one, many }) => ({
  order: one(orders, { fields: [returnRequests.orderId], references: [orders.id] }),
  items: many(returnItems),
}));

export const returnItemsRelations = relations(returnItems, ({ one }) => ({
  request: one(returnRequests, {
    fields: [returnItems.returnRequestId],
    references: [returnRequests.id],
  }),
  orderItem: one(orderItems, { fields: [returnItems.orderItemId], references: [orderItems.id] }),
}));
