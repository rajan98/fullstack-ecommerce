/** Writing and reading the audit trail of admin changes. */
import 'server-only';
import { and, count, desc, eq, gte, lt, sql } from 'drizzle-orm';
import { headers } from 'next/headers';
import { env } from '@/config/env';
import { db } from '@/db/client';
import { auditLogs, user } from '@/db/schema';
import { clientIp } from '@/lib/client-ip';
import { addDaysInTz, parseDay } from '@/lib/datetime';
import { contains, paginate } from '@/lib/db-helpers';
import type { ListParams } from '@/lib/list-params';
import { logger } from '@/lib/logger';
import { auditChanges, auditEntityId } from './audit-changes';

export type AuditSpec = {
  /** e.g. "product.update". */
  action: string;
  entityType: string;
  /** Also record failures, for actions that can partly succeed before throwing. */
  partial?: boolean;
};

async function requestIp() {
  try {
    return clientIp(await headers(), Number(env.TRUSTED_PROXY_HOPS) || 1);
  } catch {
    return null; // outside a request (tests, scripts)
  }
}

/** Record a change. Never fails the action it describes: a write error is only logged. */
export async function audit(
  actorId: string,
  { action, entityType }: AuditSpec,
  input: unknown,
  result?: unknown,
) {
  // Counts and the like from the result; ids are already in entityId.
  const outcome = typeof result === 'object' && result !== null && !('id' in result);
  try {
    await db.insert(auditLogs).values({
      actorId,
      action,
      entityType,
      entityId: auditEntityId(input, result),
      changes: auditChanges(outcome ? { ...(input as object), result } : input),
      ip: await requestIp(),
    });
  } catch (error) {
    logger.error('Audit log write failed', { action, error });
  }
}

export type AuditFilters = {
  action?: string;
  entityType?: string;
  /** Calendar days (YYYY-MM-DD) in the store time zone, inclusive. */
  from?: string;
  to?: string;
};

/** Newest first; `q` matches the actor's email. */
export function listAuditLogs(
  params: ListParams<'createdAt'>,
  { action, entityType, from, to }: AuditFilters = {},
) {
  const where = and(
    params.q ? contains(user.email, params.q) : undefined,
    action ? eq(auditLogs.action, action) : undefined,
    entityType ? eq(auditLogs.entityType, entityType) : undefined,
    from ? gte(auditLogs.createdAt, parseDay(from)) : undefined,
    to ? lt(auditLogs.createdAt, addDaysInTz(parseDay(to), 1)) : undefined,
  );
  const base = () =>
    db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        changes: auditLogs.changes,
        ip: auditLogs.ip,
        createdAt: auditLogs.createdAt,
        actor: sql<string>`coalesce(${user.email}, 'Deleted user')`,
      })
      .from(auditLogs)
      .leftJoin(user, eq(user.id, auditLogs.actorId))
      .where(where);
  return paginate(
    params,
    (limit, offset) =>
      base()
        .orderBy(params.dir === 'asc' ? auditLogs.createdAt : desc(auditLogs.createdAt))
        .limit(limit)
        .offset(offset),
    async () =>
      (
        await db
          .select({ n: count() })
          .from(auditLogs)
          .leftJoin(user, eq(user.id, auditLogs.actorId))
          .where(where)
      )[0]!.n,
  );
}

export type AuditEntry = Awaited<ReturnType<typeof listAuditLogs>>['items'][number];

/** Distinct actions and entity types, for the filter lists. */
export async function getAuditFacets() {
  const rows = await db
    .selectDistinct({ action: auditLogs.action, entityType: auditLogs.entityType })
    .from(auditLogs);
  return {
    actions: [...new Set(rows.map((r) => r.action))].sort(),
    entityTypes: [...new Set(rows.map((r) => r.entityType))].sort(),
  };
}
