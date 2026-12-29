/** Admin audit trail and rate limit counters (specs §7.2 Ops). */
import { index, integer, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { createdAt, id } from '../columns';

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: id(),
    /** No foreign key: the trail must survive deleted accounts. */
    actorId: text('actor_id').notNull(),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    /** The submitted input, with long values trimmed and secrets removed. */
    changes: jsonb('changes').$type<Record<string, unknown>>().notNull().default({}),
    ip: text('ip'),
    createdAt: createdAt(),
  },
  (t) => [
    index('audit_logs_created_idx').on(t.createdAt),
    index('audit_logs_actor_idx').on(t.actorId),
    index('audit_logs_entity_idx').on(t.entityType, t.entityId),
  ],
).enableRLS();

/** Fixed-window request counters (lib/rate-limit.ts); old rows are removed by the cleanup cron. */
export const rateLimits = pgTable(
  'rate_limits',
  {
    key: text('key').primaryKey(),
    count: integer('count').notNull(),
    windowStart: timestamp('window_start', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('rate_limits_window_idx').on(t.windowStart)],
).enableRLS();
