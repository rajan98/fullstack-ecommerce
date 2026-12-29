/** "Notify me" requests for sold-out variants, emailed once when stock returns. */
import 'server-only';
import { and, count, eq, inArray, isNull, sql } from 'drizzle-orm';
import { getStorage } from '@/adapters/storage';
import { config } from '@/config';
import { ConflictError, NotFoundError } from '@/core/errors';
import { db } from '@/db/client';
import { backInStockRequests, productImages, products, productVariants } from '@/db/schema';
import { absoluteUrl } from '@/lib/utils';
import { COLOR, isAvailable, SIZE } from '@/modules/catalog/variants';
import { sendBackInStock } from '@/modules/notifications/send';

/** The same rule as isAvailable(), for queries. */
function inStock() {
  const { trackStock, allowBackorder } = config.commerce.inventory;
  return trackStock && !allowBackorder ? sql`v.stock > 0` : sql`true`;
}

export async function requestBackInStock(
  { variantId, email }: { variantId: string; email: string },
  userId: string | null,
) {
  const [variant] = await db
    .select({ stock: productVariants.stock, status: products.status })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(eq(productVariants.id, variantId));
  if (!variant || variant.status !== 'active') throw new NotFoundError('Product not found');
  if (isAvailable(variant.stock)) {
    throw new ConflictError('Good news: it’s back in stock. Reload the page to order it.');
  }
  await db
    .insert(backInStockRequests)
    .values({ variantId, email, userId })
    .onConflictDoUpdate({
      target: [backInStockRequests.variantId, backInStockRequests.email],
      set: { notifiedAt: null },
    });
}

async function variantDetails(variantIds: string[]) {
  const rows = await db
    .select({
      variantId: productVariants.id,
      productId: products.id,
      name: products.name,
      slug: products.slug,
      optionValues: productVariants.optionValues,
    })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(inArray(productVariants.id, variantIds));
  const images = await db
    .select({
      productId: productImages.productId,
      key: productImages.storageKey,
      color: productImages.color,
    })
    .from(productImages)
    .where(
      inArray(
        productImages.productId,
        rows.map((r) => r.productId),
      ),
    )
    .orderBy(productImages.position);
  return new Map(
    rows.map((row) => {
      const color = row.optionValues[COLOR];
      const own = images.filter((i) => i.productId === row.productId);
      const image = own.find((i) => i.color === color) ?? own[0];
      const query = color ? `?color=${encodeURIComponent(color)}` : '';
      return [
        row.variantId,
        {
          productName: row.name,
          details: [color, row.optionValues[SIZE]].filter(Boolean).join(' · '),
          imageUrl: image ? absoluteUrl(getStorage().getPublicUrl(image.key)) : null,
          url: absoluteUrl(`/products/${row.slug}${query}`),
        },
      ];
    }),
  );
}

/**
 * Email everyone waiting for these variants, if they are back on sale. Each request is claimed
 * first, so two restocks at once can't email anyone twice. Returns how many emails went out.
 */
export async function notifyRestocked(variantIds: string[]): Promise<number> {
  const claimed = await db
    .update(backInStockRequests)
    .set({ notifiedAt: new Date() })
    .where(
      and(
        inArray(backInStockRequests.variantId, variantIds),
        isNull(backInStockRequests.notifiedAt),
        sql`exists (select 1 from ${productVariants} v
          inner join ${products} p on p.id = v.product_id
          where v.id = ${backInStockRequests.variantId} and p.status = 'active' and ${inStock()})`,
      ),
    )
    .returning({
      id: backInStockRequests.id,
      email: backInStockRequests.email,
      variantId: backInStockRequests.variantId,
    });
  if (claimed.length === 0) return 0;

  const details = await variantDetails([...new Set(claimed.map((r) => r.variantId))]);
  let sent = 0;
  for (const request of claimed) {
    if (await sendBackInStock({ to: request.email, ...details.get(request.variantId)! })) {
      sent++;
    } else {
      // Try again at the next restock.
      await db
        .update(backInStockRequests)
        .set({ notifiedAt: null })
        .where(eq(backInStockRequests.id, request.id));
    }
  }
  return sent;
}

/** Waiting requests per variant, for the inventory page. */
export async function countPendingByVariant(variantIds: string[]): Promise<Map<string, number>> {
  if (variantIds.length === 0) return new Map();
  const rows = await db
    .select({ variantId: backInStockRequests.variantId, n: count() })
    .from(backInStockRequests)
    .where(
      and(
        inArray(backInStockRequests.variantId, variantIds),
        isNull(backInStockRequests.notifiedAt),
      ),
    )
    .groupBy(backInStockRequests.variantId);
  return new Map(rows.map((r) => [r.variantId, r.n]));
}
