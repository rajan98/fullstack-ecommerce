/** Saved products of signed-in buyers. */
import 'server-only';
import { and, asc, count, desc, eq, inArray } from 'drizzle-orm';
import { NotFoundError, ValidationError } from '@/core/errors';
import { db } from '@/db/client';
import { products, productVariants, wishlistItems } from '@/db/schema';
import { addItem } from '@/modules/cart/service';
import { getProductCardsByIds } from '@/modules/catalog/storefront';
import { isAvailable } from '@/modules/catalog/variants';

const MAX_ITEMS = 200;

const mine = (userId: string, productId: string) =>
  and(eq(wishlistItems.userId, userId), eq(wishlistItems.productId, productId));

/** Ids of saved products that are still on sale, newest first. */
export async function getWishlistIds(userId: string): Promise<string[]> {
  const rows = await db
    .select({ id: wishlistItems.productId })
    .from(wishlistItems)
    .innerJoin(products, eq(products.id, wishlistItems.productId))
    .where(and(eq(wishlistItems.userId, userId), eq(products.status, 'active')))
    .orderBy(desc(wishlistItems.createdAt));
  return rows.map((row) => row.id);
}

/** The saved products with the variants that can be moved to the cart. */
export async function listWishlist(userId: string) {
  const ids = await getWishlistIds(userId);
  if (ids.length === 0) return [];
  const [cards, variants] = await Promise.all([
    getProductCardsByIds(ids),
    db
      .select({
        id: productVariants.id,
        productId: productVariants.productId,
        title: productVariants.title,
        stock: productVariants.stock,
      })
      .from(productVariants)
      .where(inArray(productVariants.productId, ids))
      .orderBy(asc(productVariants.position)),
  ]);
  return cards.map((card) => ({
    // "Move to cart" replaces the card's quick add, so the item leaves the list.
    card: { ...card, quickAddVariantId: null },
    options: variants
      .filter((v) => v.productId === card.id && isAvailable(v.stock))
      .map(({ id, title }) => ({ id, title })),
    /** More than one variant: the buyer has to choose. */
    needsChoice: variants.filter((v) => v.productId === card.id).length > 1,
  }));
}

export type WishlistEntry = Awaited<ReturnType<typeof listWishlist>>[number];

export async function removeFromWishlist(userId: string, productId: string) {
  await db.delete(wishlistItems).where(mine(userId, productId));
}

/** Save or unsave a product; returns whether it is saved now. */
export async function toggleWishlist(userId: string, productId: string): Promise<boolean> {
  const removed = await db
    .delete(wishlistItems)
    .where(mine(userId, productId))
    .returning({ id: wishlistItems.id });
  if (removed.length) return false;

  const [product] = await db
    .select({ id: products.id })
    .from(products)
    .where(and(eq(products.id, productId), eq(products.status, 'active')));
  if (!product) throw new NotFoundError('Product not found');
  const [saved] = await db
    .select({ n: count() })
    .from(wishlistItems)
    .where(eq(wishlistItems.userId, userId));
  if (saved!.n >= MAX_ITEMS) throw new ValidationError('Your wishlist is full');
  await db.insert(wishlistItems).values({ userId, productId }).onConflictDoNothing();
  return true;
}

/** Add to the cart (respecting stock) and take it off the wishlist. */
export async function moveToCart(
  userId: string,
  cartId: string,
  { productId, variantId }: { productId: string; variantId?: string },
) {
  const variants = await db
    .select({ id: productVariants.id })
    .from(productVariants)
    .where(eq(productVariants.productId, productId));
  const chosen = variantId ?? (variants.length === 1 ? variants[0]!.id : undefined);
  if (!chosen) throw new ValidationError('Choose a size first');
  if (!variants.some((v) => v.id === chosen)) throw new NotFoundError('Product not found');
  await addItem(cartId, chosen, 1);
  await removeFromWishlist(userId, productId);
}
