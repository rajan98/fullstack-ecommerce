/** Admin audit trail (specs §7.2 Ops). */
import { index, jsonb, pgTable, text } from 'drizzle-orm/pg-core';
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
