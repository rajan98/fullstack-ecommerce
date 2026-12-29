/** State of third-party integrations (specs §7.2). */
import { pgTable, text, timestamp } from 'drizzle-orm/pg-core';

/** Cached API tokens of vendors that use expiring logins (Shiprocket). Server only. */
export const integrationTokens = pgTable('integration_tokens', {
  provider: text('provider').primaryKey(),
  token: text('token').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
}).enableRLS();
