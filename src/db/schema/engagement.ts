/** Wishlists, product reviews and back-in-stock requests (specs §7.2). */
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
// Relative imports: drizzle-kit can't resolve "@/" aliases.
import { REVIEW_FITS, REVIEW_STATUSES } from '../../modules/reviews/labels';
import { createdAt, id, timestamps } from '../columns';
import { user } from './auth';
import { products, productVariants } from './catalog';
import { orders } from './orders';

export const reviewStatus = pgEnum('review_status', REVIEW_STATUSES);
export const reviewFit = pgEnum('review_fit', REVIEW_FITS);

export const wishlistItems = pgTable(
  'wishlist_items',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('wishlist_user_product_uq').on(t.userId, t.productId),
    index('wishlist_product_idx').on(t.productId),
  ],
).enableRLS();

export const reviews = pgTable(
  'reviews',
  {
    id: id(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
    rating: smallint('rating').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    fit: reviewFit('fit'),
    status: reviewStatus('status').notNull().default('pending'),
    isVerifiedPurchase: boolean('is_verified_purchase').notNull().default(false),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('reviews_product_user_uq').on(t.productId, t.userId),
    index('reviews_listing_idx').on(t.productId, t.status, t.createdAt),
    index('reviews_user_idx').on(t.userId),
    index('reviews_order_idx').on(t.orderId),
    index('reviews_status_idx').on(t.status, t.createdAt),
    check('reviews_rating_range', sql`${t.rating} between 1 and 5`),
  ],
).enableRLS();

export const backInStockRequests = pgTable(
  'back_in_stock_requests',
  {
    id: id(),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    /** Set once the email went out; asking again clears it. */
    notifiedAt: timestamp('notified_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('back_in_stock_variant_email_uq').on(t.variantId, t.email),
    index('back_in_stock_pending_idx')
      .on(t.variantId)
      .where(sql`${t.notifiedAt} is null`),
    index('back_in_stock_user_idx').on(t.userId),
  ],
).enableRLS();
