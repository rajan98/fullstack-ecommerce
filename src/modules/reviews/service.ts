/** Product reviews: who may write one, moderation and the product's average rating. */
import 'server-only';
import { and, count, desc, eq, inArray, sql } from 'drizzle-orm';
import { config } from '@/config';
import { ConflictError, ForbiddenError, NotFoundError } from '@/core/errors';
import { db, type Tx } from '@/db/client';
import { orderItems, orders, products, reviews, user } from '@/db/schema';
import { contains, paginate, uniqueViolation } from '@/lib/db-helpers';
import type { ListParams } from '@/lib/list-params';
import type { ReviewFit, ReviewStatus } from './labels';
import type { ReviewInput } from './schemas';

export const REVIEWS_PER_PAGE = 5;

const approvedFor = (productId: string) =>
  and(eq(reviews.productId, productId), eq(reviews.status, 'approved'));

/** "Asha Rao" → "Asha R.", so reviewers aren't fully identified. */
export function publicName(name: string): string {
  const [first = '', ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0]!.toUpperCase()}.` : first || 'Buyer';
}

export async function getReviewSummary(productId: string) {
  const rows = await db
    .select({ rating: reviews.rating, fit: reviews.fit, n: count() })
    .from(reviews)
    .where(approvedFor(productId))
    .groupBy(reviews.rating, reviews.fit);
  const total = rows.reduce((sum, r) => sum + r.n, 0);
  const sum = rows.reduce((s, r) => s + r.rating * r.n, 0);
  const fits = new Map<ReviewFit, number>();
  for (const r of rows) if (r.fit) fits.set(r.fit, (fits.get(r.fit) ?? 0) + r.n);
  const answered = [...fits.values()].reduce((a, b) => a + b, 0);
  const [top] = [...fits].sort((a, b) => b[1] - a[1]);
  return {
    count: total,
    average: total ? Math.round((sum / total) * 10) / 10 : 0,
    /** Stars 5 → 1. */
    histogram: [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: rows.filter((r) => r.rating === stars).reduce((s, r) => s + r.n, 0),
    })),
    /** The most common fit answer and how many answered it, e.g. 68% true to size. */
    fit: top ? { value: top[0], percent: Math.round((top[1] / answered) * 100), answered } : null,
  };
}

export async function listApprovedReviews(productId: string, page: number) {
  const where = approvedFor(productId);
  const result = await paginate(
    { page, pageSize: REVIEWS_PER_PAGE },
    (limit, offset) =>
      db
        .select({
          id: reviews.id,
          rating: reviews.rating,
          title: reviews.title,
          body: reviews.body,
          fit: reviews.fit,
          verified: reviews.isVerifiedPurchase,
          createdAt: reviews.createdAt,
          author: user.name,
        })
        .from(reviews)
        .innerJoin(user, eq(user.id, reviews.userId))
        .where(where)
        .orderBy(desc(reviews.createdAt), desc(reviews.id))
        .limit(limit)
        .offset(offset),
    async () => (await db.select({ n: count() }).from(reviews).where(where))[0]!.n,
  );
  return {
    ...result,
    items: result.items.map((r) => ({ ...r, author: publicName(r.author) })),
  };
}

/** The user's delivered order containing the product, if any. */
async function deliveredOrder(userId: string, productId: string) {
  const [order] = await db
    .select({ id: orders.id })
    .from(orders)
    .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
    .where(
      and(
        eq(orders.userId, userId),
        eq(orders.status, 'delivered'),
        eq(orderItems.productId, productId),
      ),
    )
    .limit(1);
  return order ?? null;
}

async function ownReview(userId: string, productId: string) {
  const [review] = await db
    .select({ status: reviews.status })
    .from(reviews)
    .where(and(eq(reviews.userId, userId), eq(reviews.productId, productId)));
  return review ?? null;
}

export type Eligibility =
  { status: 'eligible' } | { status: 'reviewed'; review: ReviewStatus } | { status: 'buy-first' };

export async function getEligibility(userId: string, productId: string): Promise<Eligibility> {
  const existing = await ownReview(userId, productId);
  if (existing) return { status: 'reviewed', review: existing.status };
  if (config.featureOptions.reviews.requirePurchase) {
    if (!(await deliveredOrder(userId, productId))) return { status: 'buy-first' };
  }
  return { status: 'eligible' };
}

/** Keep products.rating_avg/count in step with the approved reviews. */
export async function recalculateProductRating(tx: Tx, productId: string) {
  const [stats] = await tx
    .select({
      average: sql<number>`coalesce(round(avg(${reviews.rating}), 1), 0)`.mapWith(Number),
      n: count(),
    })
    .from(reviews)
    .where(approvedFor(productId));
  await tx
    .update(products)
    // updatedAt stays: the product form uses it to spot edits made meanwhile.
    .set({ ratingAvg: stats!.average, ratingCount: stats!.n, updatedAt: sql`updated_at` })
    .where(eq(products.id, productId));
}

/** Changes to one product's reviews run one at a time, so the average is never stale. */
async function lockProduct(tx: Tx, productId: string) {
  const [product] = await tx
    .select({ id: products.id, status: products.status })
    .from(products)
    .where(eq(products.id, productId))
    .for('no key update');
  if (!product) throw new NotFoundError('Product not found');
  return product;
}

export async function submitReview(userId: string, input: ReviewInput) {
  const { productId } = input;
  const order = await deliveredOrder(userId, productId);
  const { requirePurchase, autoApprove } = config.featureOptions.reviews;
  if (requirePurchase && !order) {
    throw new ForbiddenError('You can review this after it is delivered to you');
  }
  const status: ReviewStatus = autoApprove ? 'approved' : 'pending';
  try {
    await db.transaction(async (tx) => {
      const product = await lockProduct(tx, productId);
      if (product.status !== 'active') throw new NotFoundError('Product not found');
      await tx.insert(reviews).values({
        ...input,
        userId,
        orderId: order?.id,
        status,
        isVerifiedPurchase: order !== null,
      });
      if (status === 'approved') await recalculateProductRating(tx, productId);
    });
  } catch (error) {
    if (uniqueViolation(error)) throw new ConflictError('You have already reviewed this product');
    throw error;
  }
  return status;
}

/** Run a change on one review, then recalculate its product. Returns the product id. */
async function changeReview(id: string, change: (tx: Tx) => Promise<unknown>) {
  const [review] = await db
    .select({ productId: reviews.productId })
    .from(reviews)
    .where(eq(reviews.id, id));
  if (!review) throw new NotFoundError('Review not found');
  await db.transaction(async (tx) => {
    await lockProduct(tx, review.productId);
    await change(tx);
    await recalculateProductRating(tx, review.productId);
  });
  return review.productId;
}

export const moderateReview = (id: string, status: 'approved' | 'rejected') =>
  changeReview(id, (tx) => tx.update(reviews).set({ status }).where(eq(reviews.id, id)));

export const deleteReview = (id: string) =>
  changeReview(id, (tx) => tx.delete(reviews).where(eq(reviews.id, id)));

export async function listReviews(
  params: ListParams<'createdAt' | 'rating'>,
  { status }: { status?: ReviewStatus } = {},
) {
  const where = and(
    params.q ? contains(products.name, params.q) : undefined,
    status ? eq(reviews.status, status) : undefined,
  );
  const column = reviews[params.sort];
  return paginate(
    params,
    (limit, offset) =>
      db
        .select({
          review: reviews,
          productName: products.name,
          productSlug: products.slug,
          email: user.email,
        })
        .from(reviews)
        .innerJoin(products, eq(products.id, reviews.productId))
        .innerJoin(user, eq(user.id, reviews.userId))
        .where(where)
        .orderBy(params.dir === 'asc' ? column : desc(column), desc(reviews.id))
        .limit(limit)
        .offset(offset),
    async () =>
      (
        await db
          .select({ n: count() })
          .from(reviews)
          .innerJoin(products, eq(products.id, reviews.productId))
          .where(where)
      )[0]!.n,
  );
}

export type AdminReviewRow = Awaited<ReturnType<typeof listReviews>>['items'][number];

export async function countPendingReviews(): Promise<number> {
  const [row] = await db.select({ n: count() }).from(reviews).where(eq(reviews.status, 'pending'));
  return row!.n;
}

/** Products of a delivered order that the buyer hasn't reviewed yet. */
export async function listProductsToReview(userId: string, orderId: string) {
  const rows = await db
    .selectDistinct({ id: products.id, name: products.name, slug: products.slug })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .innerJoin(products, eq(products.id, orderItems.productId))
    .where(
      and(
        eq(orders.id, orderId),
        eq(orders.userId, userId),
        eq(orders.status, 'delivered'),
        eq(products.status, 'active'),
      ),
    );
  if (rows.length === 0) return [];
  const done = await db
    .select({ productId: reviews.productId })
    .from(reviews)
    .where(
      and(
        eq(reviews.userId, userId),
        inArray(
          reviews.productId,
          rows.map((r) => r.id),
        ),
      ),
    );
  const reviewed = new Set(done.map((r) => r.productId));
  return rows.filter((r) => !reviewed.has(r.id));
}
