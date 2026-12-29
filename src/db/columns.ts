/** Column helpers shared by all tables. Usage: pgTable('x', { id: id(), price: money('price'), ...timestamps }) */
import { integer, timestamp, uuid } from 'drizzle-orm/pg-core';

/** Random UUID primary key. */
export const id = () => uuid('id').primaryKey().defaultRandom();

/** Creation time (UTC). */
export const createdAt = () =>
  timestamp('created_at', { withTimezone: true }).defaultNow().notNull();

/** created_at + updated_at for mutable tables; updated_at is set by Drizzle on update. */
export const timestamps = {
  createdAt: createdAt(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
};

/** Money in integer minor units (paise). */
export const money = (name: string) => integer(name);
