/** Customer tables: saved addresses (specs §7.2). */
import { relations, sql } from 'drizzle-orm';
import { boolean, index, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { id, timestamps } from '../columns';
import { user } from './auth';

export const addresses = pgTable(
  'addresses',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    label: text('label'),
    fullName: text('full_name').notNull(),
    phone: text('phone').notNull(),
    line1: text('line1').notNull(),
    line2: text('line2'),
    landmark: text('landmark'),
    city: text('city').notNull(),
    /** GST state code for India (specs §18.2). */
    stateCode: text('state_code').notNull(),
    postalCode: text('postal_code').notNull(),
    country: text('country').notNull(),
    /** Buyer GSTIN for business (B2B) purchases. */
    gstin: text('gstin'),
    isDefaultShipping: boolean('is_default_shipping').notNull().default(false),
    isDefaultBilling: boolean('is_default_billing').notNull().default(false),
    ...timestamps,
  },
  (t) => [
    index('addresses_user_idx').on(t.userId),
    // The database guarantees at most one default of each kind per user.
    uniqueIndex('addresses_default_shipping_uq')
      .on(t.userId)
      .where(sql`${t.isDefaultShipping}`),
    uniqueIndex('addresses_default_billing_uq')
      .on(t.userId)
      .where(sql`${t.isDefaultBilling}`),
  ],
).enableRLS();

export const addressesRelations = relations(addresses, ({ one }) => ({
  user: one(user, { fields: [addresses.userId], references: [user.id] }),
}));
