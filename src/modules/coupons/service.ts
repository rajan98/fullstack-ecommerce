/** Coupon lookups, redemption inside the order transaction, and admin CRUD. */
import 'server-only';
import { and, count, desc, eq, isNull, lt, or, sql, sum, type SQL } from 'drizzle-orm';
import { ConflictError, NotFoundError, ValidationError } from '@/core/errors';
import { db, type Tx } from '@/db/client';
import { categories, couponRedemptions, coupons, orders } from '@/db/schema';
import { contains, paginate, uniqueViolation } from '@/lib/db-helpers';
import type { ListParams } from '@/lib/list-params';
import { toSchedule } from '@/lib/schedule';
import { descendantIds } from '@/modules/catalog/category-tree';
import { checkCoupon, CouponError, type CouponContext } from './rules';
import type { CouponData } from './schemas';

export type Coupon = typeof coupons.$inferSelect;
type Buyer = { userId: string | null; email?: string | null };

/** Redemptions by this account or email address. */
const byBuyer = (couponId: string, { userId, email }: Buyer): SQL | undefined => {
  const who = [
    userId ? eq(couponRedemptions.userId, userId) : undefined,
    email ? eq(couponRedemptions.email, email) : undefined,
  ].filter((c) => c !== undefined);
  return who.length ? and(eq(couponRedemptions.couponId, couponId), or(...who)) : sql`false`;
};

async function usedBy(executor: Pick<Tx, 'select'>, couponId: string, buyer: Buyer) {
  const [row] = await executor
    .select({ n: count() })
    .from(couponRedemptions)
    .where(byBuyer(couponId, buyer));
  return row!.n;
}

/** Choosing a category includes its subcategories. */
async function withSubcategories(ids: string[]) {
  if (ids.length === 0) return ids;
  const all = await db
    .select({ id: categories.id, parentId: categories.parentId, position: categories.position })
    .from(categories);
  return [...new Set(ids.flatMap((id) => [id, ...descendantIds(all, id)]))];
}

/** The discount a code gives this cart; throws CouponError when it can't be used. */
export async function validateCoupon(code: string, lines: CouponContext['lines'], buyer: Buyer) {
  const [coupon] = await db.select().from(coupons).where(eq(coupons.code, code));
  const discount = checkCoupon(
    coupon ? { ...coupon, categoryIds: await withSubcategories(coupon.categoryIds) } : null,
    { lines, usedByBuyer: coupon ? await usedBy(db, coupon.id, buyer) : 0 },
  );
  return { id: coupon!.id, code: coupon!.code, description: coupon!.description, discount };
}

export type ValidCoupon = Awaited<ReturnType<typeof validateCoupon>>;

/**
 * Count a use of the coupon for a new order. The update locks the coupon row, so two orders can't
 * both take the last use, or both pass the per-customer check.
 */
export async function redeemCoupon(
  tx: Tx,
  couponId: string,
  { orderId, userId, email, amount }: Buyer & { orderId: string; email: string; amount: number },
) {
  const [coupon] = await tx
    .update(coupons)
    .set({ usedCount: sql`${coupons.usedCount} + 1` })
    .where(
      and(
        eq(coupons.id, couponId),
        eq(coupons.isActive, true),
        or(isNull(coupons.usageLimit), lt(coupons.usedCount, coupons.usageLimit)),
      ),
    )
    .returning({ perCustomer: coupons.usageLimitPerCustomer });
  if (!coupon) throw new CouponError('This code has been fully used');
  if (
    coupon.perCustomer !== null &&
    (await usedBy(tx, couponId, { userId, email })) >= coupon.perCustomer
  ) {
    throw new CouponError('You have already used this code');
  }
  await tx.insert(couponRedemptions).values({ couponId, orderId, userId, email, amount });
}

/** Give the use back when its order is cancelled; does nothing otherwise. */
export async function releaseCoupon(tx: Tx, orderId: string) {
  const [released] = await tx
    .delete(couponRedemptions)
    .where(eq(couponRedemptions.orderId, orderId))
    .returning({ couponId: couponRedemptions.couponId });
  if (!released) return;
  await tx
    .update(coupons)
    .set({ usedCount: sql`greatest(${coupons.usedCount} - 1, 0)` })
    .where(eq(coupons.id, released.couponId));
}

// ── Admin ────────────────────────────────────────────────────────────

export async function listCoupons(params: ListParams<'code' | 'createdAt' | 'usedCount'>) {
  const where = params.q ? contains(coupons.code, params.q) : undefined;
  const column = coupons[params.sort];
  return paginate(
    params,
    (limit, offset) =>
      db
        .select()
        .from(coupons)
        .where(where)
        .orderBy(params.dir === 'asc' ? column : desc(column), coupons.code)
        .limit(limit)
        .offset(offset),
    async () => (await db.select({ n: count() }).from(coupons).where(where))[0]!.n,
  );
}

export async function getCoupon(id: string): Promise<Coupon> {
  const [coupon] = await db.select().from(coupons).where(eq(coupons.id, id));
  if (!coupon) throw new NotFoundError('Coupon not found');
  return coupon;
}

/** Times used, money saved and the latest orders. */
export async function getCouponUsage(id: string) {
  const [[totals], recent] = await Promise.all([
    db
      .select({ uses: count(), saved: sum(couponRedemptions.amount).mapWith(Number) })
      .from(couponRedemptions)
      .where(eq(couponRedemptions.couponId, id)),
    db
      .select({
        orderId: orders.id,
        orderNumber: orders.orderNumber,
        email: couponRedemptions.email,
        amount: couponRedemptions.amount,
        createdAt: couponRedemptions.createdAt,
      })
      .from(couponRedemptions)
      .innerJoin(orders, eq(orders.id, couponRedemptions.orderId))
      .where(eq(couponRedemptions.couponId, id))
      .orderBy(desc(couponRedemptions.createdAt))
      .limit(10),
  ]);
  return { uses: totals!.uses, saved: totals!.saved ?? 0, recent };
}

function couponRow({ startsOn, endsOn, ...data }: CouponData) {
  return {
    ...data,
    ...toSchedule({ startsOn, endsOn }),
    value: data.type === 'free_shipping' ? 0 : data.value!,
    maxDiscount: data.type === 'percent' ? data.maxDiscount : null,
    categoryIds: data.appliesTo === 'categories' ? data.categoryIds : [],
  };
}

const duplicate = (error: unknown) => {
  if (uniqueViolation(error)) {
    throw new ValidationError('A coupon with this code exists', {
      code: ['This code is taken'],
    });
  }
  throw error;
};

export async function createCoupon(data: CouponData): Promise<string> {
  const [row] = await db
    .insert(coupons)
    .values(couponRow(data))
    .returning({ id: coupons.id })
    .catch(duplicate);
  return row!.id;
}

export async function updateCoupon(id: string, data: CouponData) {
  const updated = await db
    .update(coupons)
    .set(couponRow(data))
    .where(eq(coupons.id, id))
    .returning({ id: coupons.id })
    .catch(duplicate);
  if (!updated.length) throw new NotFoundError('Coupon not found');
}

/** Used coupons stay for the order history; turn them off instead. */
export async function deleteCoupon(id: string) {
  const [used] = await db
    .select({ n: count() })
    .from(couponRedemptions)
    .where(eq(couponRedemptions.couponId, id));
  if (used!.n > 0) throw new ConflictError('This coupon was used. Turn it off instead.');
  await db.delete(coupons).where(eq(coupons.id, id));
}
