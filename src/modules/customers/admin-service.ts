/** Customer admin: list, details, roles and bans (admin only). */
import 'server-only';
import { and, asc, count, desc, eq, or, sql, type SQL } from 'drizzle-orm';
import { ConflictError, NotFoundError } from '@/core/errors';
import type { Role } from '@/core/types';
import { db } from '@/db/client';
import { orders, user } from '@/db/schema';
import { contains, paginate } from '@/lib/db-helpers';
import type { ListParams } from '@/lib/list-params';

/** Money the customer paid and kept: confirmed and later, not cancelled, minus refunds. */
const spent = sql<number>`coalesce(sum(${orders.total}) filter (
  where ${orders.status} not in ('pending_payment', 'cancelled') and ${orders.paymentStatus} <> 'refunded'
), 0)`.mapWith(Number);
const orderCount = sql<number>`count(${orders.id}) filter (
  where ${orders.status} <> 'pending_payment'
)`.mapWith(Number);

export function listCustomers(
  params: ListParams<'createdAt' | 'name' | 'orders' | 'spent'>,
  { role }: { role?: Role } = {},
) {
  const search: SQL | undefined = params.q
    ? or(
        contains(user.name, params.q),
        contains(user.email, params.q),
        contains(user.phone, params.q),
      )
    : undefined;
  const where = and(search, role && eq(user.role, role));
  const sortBy = {
    createdAt: user.createdAt,
    name: user.name,
    orders: orderCount,
    spent,
  }[params.sort];
  return paginate(
    params,
    (limit, offset) =>
      db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          banned: user.banned,
          createdAt: user.createdAt,
          orders: orderCount,
          spent,
        })
        .from(user)
        .leftJoin(orders, eq(orders.userId, user.id))
        .where(where)
        .groupBy(user.id)
        .orderBy(params.dir === 'asc' ? asc(sortBy) : desc(sortBy), asc(user.id))
        .limit(limit)
        .offset(offset),
    async () => (await db.select({ n: count() }).from(user).where(where))[0]!.n,
  );
}

export async function getCustomer(id: string) {
  const [customer] = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      banned: user.banned,
      banReason: user.banReason,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
    })
    .from(user)
    .where(eq(user.id, id));
  if (!customer) throw new NotFoundError('Customer not found');
  return customer;
}

/**
 * Change someone's role. Admins can't change their own, so the last admin can never be removed,
 * even by two admins demoting each other at once.
 */
export async function changeRole(actorId: string, userId: string, role: Role) {
  if (actorId === userId) throw new ConflictError('You can’t change your own role');
  await db.transaction(async (tx) => {
    const admins = await tx
      .select({ id: user.id })
      .from(user)
      .where(and(eq(user.role, 'admin'), sql`${user.banned} is not true`))
      .for('update');
    if (!admins.some((a) => a.id === actorId)) {
      throw new ConflictError('Only admins can change roles');
    }
    const [updated] = await tx
      .update(user)
      .set({ role })
      .where(eq(user.id, userId))
      .returning({ id: user.id });
    if (!updated) throw new NotFoundError('Customer not found');
  });
}
