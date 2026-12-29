/** Shopping carts (specs §7.2). Guest carts have no user; signed-in users have exactly one. */
import { relations, sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { createdAt, id, money, timestamps } from '../columns';
import { user } from './auth';
import { productVariants } from './catalog';

export const carts = pgTable(
  'carts',
  {
    id: id(),
    userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('carts_user_uq')
      .on(t.userId)
      .where(sql`${t.userId} is not null`),
    // Stale guest carts are cleaned up by age (P12).
    index('carts_updated_idx').on(t.updatedAt),
  ],
).enableRLS();

export const cartItems = pgTable(
  'cart_items',
  {
    id: id(),
    cartId: uuid('cart_id')
      .notNull()
      .references(() => carts.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull(),
    /** Price the shopper last saw; a different price today shows a warning. */
    seenPrice: money('seen_price').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('cart_items_variant_uq').on(t.cartId, t.variantId),
    index('cart_items_variant_idx').on(t.variantId),
    check('cart_items_quantity_positive', sql`${t.quantity} > 0`),
  ],
).enableRLS();

export const cartsRelations = relations(carts, ({ many }) => ({ items: many(cartItems) }));

export const cartItemsRelations = relations(cartItems, ({ one }) => ({
  cart: one(carts, { fields: [cartItems.cartId], references: [carts.id] }),
  variant: one(productVariants, {
    fields: [cartItems.variantId],
    references: [productVariants.id],
  }),
}));
