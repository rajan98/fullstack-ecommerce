/** Coupons, their redemptions and newsletter subscribers (specs §7.2). */
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
// Relative imports: drizzle-kit can't resolve "@/" aliases.
import { COUPON_SCOPES, COUPON_TYPES } from '../../modules/coupons/labels';
import { SUBSCRIBER_STATUSES } from '../../modules/newsletter/labels';
import { createdAt, id, money, timestamps } from '../columns';
import { user } from './auth';
import { orders } from './orders';

export const couponType = pgEnum('coupon_type', COUPON_TYPES);
export const couponScope = pgEnum('coupon_scope', COUPON_SCOPES);
export const subscriberStatus = pgEnum('subscriber_status', SUBSCRIBER_STATUSES);

export const coupons = pgTable(
  'coupons',
  {
    id: id(),
    code: text('code').notNull().unique(),
    description: text('description').notNull().default(''),
    type: couponType('type').notNull(),
    /** Percent (1–100) or paise; 0 for free shipping. */
    value: integer('value').notNull().default(0),
    minSubtotal: money('min_subtotal'),
    maxDiscount: money('max_discount'),
    usageLimit: integer('usage_limit'),
    usageLimitPerCustomer: integer('usage_limit_per_customer'),
    usedCount: integer('used_count').notNull().default(0),
    appliesTo: couponScope('applies_to').notNull().default('all'),
    categoryIds: uuid('category_ids')
      .array()
      .notNull()
      .default(sql`'{}'::uuid[]`),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    /** Exclusive: the start of the day after the last valid day. */
    endsAt: timestamp('ends_at', { withTimezone: true }),
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (t) => [check('coupons_code_upper', sql`${t.code} = upper(${t.code})`)],
).enableRLS();

export const couponRedemptions = pgTable(
  'coupon_redemptions',
  {
    id: id(),
    couponId: uuid('coupon_id')
      .notNull()
      .references(() => coupons.id, { onDelete: 'restrict' }),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    email: text('email').notNull(),
    /** Paise the coupon saved. */
    amount: money('amount').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('coupon_redemptions_order_uq').on(t.orderId),
    index('coupon_redemptions_coupon_email_idx').on(t.couponId, t.email),
    index('coupon_redemptions_coupon_user_idx').on(t.couponId, t.userId),
    index('coupon_redemptions_user_idx').on(t.userId),
  ],
).enableRLS();

export const newsletterSubscribers = pgTable(
  'newsletter_subscribers',
  {
    id: id(),
    email: text('email').notNull().unique(),
    status: subscriberStatus('status').notNull().default('pending'),
    /** Secret in the confirm and unsubscribe links. */
    token: text('token').notNull().unique(),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index('newsletter_status_idx').on(t.status, t.createdAt)],
).enableRLS();
