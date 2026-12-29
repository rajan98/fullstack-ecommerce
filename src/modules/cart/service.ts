/**
 * Cart reads and writes. Callers pass the cart id resolved by identity.ts, so a line can only be
 * changed through the cart it belongs to.
 */
import 'server-only';
import { and, asc, count, eq, inArray, isNull } from 'drizzle-orm';
import { getStorage } from '@/adapters/storage';
import { ConflictError, NotFoundError, OutOfStockError, ValidationError } from '@/core/errors';
import { db, type Tx } from '@/db/client';
import { cartItems, carts, productImages, products, productVariants } from '@/db/schema';
import { formatMoney } from '@/lib/money';
import { COLOR, SIZE } from '@/modules/catalog/variants';
import { MAX_CART_LINES, MAX_LINE_QUANTITY, maxQuantity } from './limits';
import { summarize, type CartLineData, type CartView } from './view';

/** A signed-in user, or a guest known by the cookie's cart id. */
export type CartOwner = { userId: string | null; guestId: string | null };

// ── Which cart ───────────────────────────────────────────────────────

/** The owner's cart id. A guest cookie can never open a user's cart. */
export async function findCart({ userId, guestId }: CartOwner): Promise<string | null> {
  const condition = userId
    ? eq(carts.userId, userId)
    : guestId
      ? and(eq(carts.id, guestId), isNull(carts.userId))
      : null;
  if (!condition) return null;
  const [cart] = await db.select({ id: carts.id }).from(carts).where(condition);
  return cart?.id ?? null;
}

export async function ensureCart(owner: CartOwner): Promise<string> {
  const existing = await findCart(owner);
  if (existing) return existing;
  const [created] = await db
    .insert(carts)
    .values({ userId: owner.userId })
    .onConflictDoNothing()
    .returning({ id: carts.id });
  // No row back: another request created this user's cart first.
  return created?.id ?? (await findCart(owner))!;
}

// ── View ─────────────────────────────────────────────────────────────

export async function getCartView(cartId: string | null): Promise<CartView> {
  const rows = cartId
    ? await db
        .select({
          id: cartItems.id,
          quantity: cartItems.quantity,
          seenPrice: cartItems.seenPrice,
          variantId: productVariants.id,
          title: productVariants.title,
          optionValues: productVariants.optionValues,
          price: productVariants.price,
          mrp: productVariants.compareAtPrice,
          stock: productVariants.stock,
          productId: products.id,
          productName: products.name,
          slug: products.slug,
          brand: products.brand,
          status: products.status,
        })
        .from(cartItems)
        .innerJoin(productVariants, eq(productVariants.id, cartItems.variantId))
        .innerJoin(products, eq(products.id, productVariants.productId))
        .where(eq(cartItems.cartId, cartId))
        .orderBy(asc(cartItems.createdAt), asc(cartItems.id))
    : [];
  if (rows.length === 0) return summarize([]);

  const productIds = [...new Set(rows.map((row) => row.productId))];
  const [images, siblings] = await Promise.all([
    db
      .select({
        productId: productImages.productId,
        color: productImages.color,
        key: productImages.storageKey,
      })
      .from(productImages)
      .where(inArray(productImages.productId, productIds))
      .orderBy(asc(productImages.position)),
    db
      .select({
        id: productVariants.id,
        productId: productVariants.productId,
        optionValues: productVariants.optionValues,
        stock: productVariants.stock,
      })
      .from(productVariants)
      .where(inArray(productVariants.productId, productIds))
      .orderBy(asc(productVariants.position)),
  ]);

  return summarize(
    rows.map((row): CartLineData => {
      const color = row.optionValues[COLOR] ?? null;
      const size = row.optionValues[SIZE] ?? null;
      const own = images.filter((i) => i.productId === row.productId);
      const image = own.find((i) => i.color === color) ?? own[0];
      const max = row.status === 'active' ? maxQuantity(row.stock) : 0;
      const available = max > 0;
      const quantity = available ? Math.min(row.quantity, max) : row.quantity;
      const label = `${row.productName}${row.title === 'Default' ? '' : ` (${row.title})`}`;

      const warnings: string[] = [];
      if (row.status !== 'active') warnings.push(`${label} is no longer available.`);
      else if (!available) warnings.push(`${label} is sold out.`);
      else {
        if (quantity < row.quantity) {
          warnings.push(`Only ${max} of ${label} left; quantity updated.`);
        }
        if (row.price !== row.seenPrice) {
          warnings.push(
            `The price of ${label} changed from ${formatMoney(row.seenPrice)} to ${formatMoney(row.price)}.`,
          );
        }
      }

      return {
        id: row.id,
        variantId: row.variantId,
        slug: row.slug,
        productName: row.productName,
        brand: row.brand,
        color,
        size,
        imageKey: image?.key ?? null,
        imageUrl: image ? getStorage().getPublicUrl(image.key) : null,
        unitPrice: row.price,
        mrp: row.mrp,
        quantity,
        maxQuantity: max,
        available,
        warning: warnings.join(' ') || null,
        sizes: siblings
          .filter(
            (s) =>
              s.productId === row.productId &&
              (s.optionValues[COLOR] ?? null) === color &&
              s.optionValues[SIZE],
          )
          .map((s) => ({
            variantId: s.id,
            size: s.optionValues[SIZE]!,
            available: maxQuantity(s.stock) > 0,
          })),
      };
    }),
  );
}

/** The view for checkout; fails if it is empty or anything can't be bought. */
export async function validateForCheckout(cartId: string | null): Promise<CartView> {
  const view = await getCartView(cartId);
  if (view.lines.length === 0) throw new ValidationError('Your cart is empty');
  const unavailable = view.lines.filter((line) => !line.available);
  if (unavailable.length > 0) {
    throw new OutOfStockError(unavailable.map((line) => line.warning).join(' '));
  }
  return view;
}

// ── Changes ──────────────────────────────────────────────────────────

/** Lock the cart for this change (and record activity). */
async function lockCart(tx: Tx, cartId: string) {
  const [cart] = await tx
    .update(carts)
    .set({ updatedAt: new Date() })
    .where(eq(carts.id, cartId))
    .returning({ id: carts.id });
  if (!cart) throw new NotFoundError('Cart not found');
}

/** An active, in-stock variant and the most of it a cart may hold. */
async function purchasable(tx: Tx, variantId: string) {
  const [variant] = await tx
    .select({
      productId: productVariants.productId,
      price: productVariants.price,
      stock: productVariants.stock,
      status: products.status,
    })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(eq(productVariants.id, variantId));
  if (!variant || variant.status !== 'active') {
    throw new ConflictError('This product is no longer available');
  }
  const max = maxQuantity(variant.stock);
  if (max === 0) throw new OutOfStockError('This item is sold out');
  return { ...variant, max };
}

async function findLine(tx: Tx, cartId: string, where: { id: string } | { variantId: string }) {
  const [line] = await tx
    .select({ id: cartItems.id, variantId: cartItems.variantId, quantity: cartItems.quantity })
    .from(cartItems)
    .where(
      and(
        eq(cartItems.cartId, cartId),
        'id' in where ? eq(cartItems.id, where.id) : eq(cartItems.variantId, where.variantId),
      ),
    );
  return line;
}

async function requireLine(tx: Tx, cartId: string, lineId: string) {
  const line = await findLine(tx, cartId, { id: lineId });
  if (!line) throw new NotFoundError('Item not found in your cart');
  return line;
}

function checkLimit(quantity: number, max: number, inCart = 0) {
  if (quantity <= max) return;
  const already = inCart ? ` (${inCart} already in your cart)` : '';
  throw new OutOfStockError(
    max === MAX_LINE_QUANTITY
      ? `You can buy up to ${max} of an item${already}`
      : `Only ${max} available${already}`,
  );
}

export async function addItem(cartId: string, variantId: string, quantity: number) {
  await db.transaction(async (tx) => {
    await lockCart(tx, cartId);
    const variant = await purchasable(tx, variantId);
    const line = await findLine(tx, cartId, { variantId });
    // A line above today's stock is shown capped, so build on the shown quantity.
    const inCart = Math.min(line?.quantity ?? 0, variant.max);
    const total = inCart + quantity;
    checkLimit(total, variant.max, inCart);

    if (line) {
      await tx
        .update(cartItems)
        .set({ quantity: total, seenPrice: variant.price })
        .where(eq(cartItems.id, line.id));
      return;
    }
    const [lines] = await tx
      .select({ n: count() })
      .from(cartItems)
      .where(eq(cartItems.cartId, cartId));
    if (lines!.n >= MAX_CART_LINES) throw new ValidationError('Your cart is full');
    await tx.insert(cartItems).values({ cartId, variantId, quantity, seenPrice: variant.price });
  });
}

/** Set a line's quantity; 0 removes it. */
export async function updateQuantity(cartId: string, lineId: string, quantity: number) {
  if (quantity === 0) return removeItem(cartId, lineId);
  await db.transaction(async (tx) => {
    await lockCart(tx, cartId);
    const line = await requireLine(tx, cartId, lineId);
    const variant = await purchasable(tx, line.variantId);
    checkLimit(quantity, variant.max);
    await tx
      .update(cartItems)
      .set({ quantity, seenPrice: variant.price })
      .where(eq(cartItems.id, line.id));
  });
}

/** Swap a line to another size/color of the same product, merging with an existing line. */
export async function changeVariant(cartId: string, lineId: string, variantId: string) {
  await db.transaction(async (tx) => {
    await lockCart(tx, cartId);
    const line = await requireLine(tx, cartId, lineId);
    if (line.variantId === variantId) return;
    const target = await purchasable(tx, variantId);
    const [current] = await tx
      .select({ productId: productVariants.productId, stock: productVariants.stock })
      .from(productVariants)
      .where(eq(productVariants.id, line.variantId));
    if (current?.productId !== target.productId) {
      throw new ConflictError('Choose a size of the same product');
    }

    const other = await findLine(tx, cartId, { variantId });
    // Start from the quantity shown; a sold-out line keeps its own.
    const shown = Math.min(line.quantity, maxQuantity(current.stock) || line.quantity);
    const quantity = Math.min(shown + (other?.quantity ?? 0), target.max);
    if (other) await tx.delete(cartItems).where(eq(cartItems.id, other.id));
    await tx
      .update(cartItems)
      .set({ variantId, quantity, seenPrice: target.price })
      .where(eq(cartItems.id, line.id));
  });
}

export async function removeItem(cartId: string, lineId: string) {
  await db.transaction(async (tx) => {
    await lockCart(tx, cartId);
    await requireLine(tx, cartId, lineId);
    await tx.delete(cartItems).where(eq(cartItems.id, lineId));
  });
}

/** Take a confirmed order's quantities out of the cart; anything added since stays. */
export async function removeOrderedItems(
  tx: Tx,
  cartId: string,
  lines: { variantId: string; quantity: number }[],
) {
  for (const { variantId, quantity } of lines) {
    const line = await findLine(tx, cartId, { variantId });
    if (!line) continue;
    if (line.quantity <= quantity) {
      await tx.delete(cartItems).where(eq(cartItems.id, line.id));
    } else {
      await tx
        .update(cartItems)
        .set({ quantity: line.quantity - quantity })
        .where(eq(cartItems.id, line.id));
    }
  }
}

/**
 * On sign-in: move the guest cart into the user's cart. Quantities of the same variant are added,
 * capped at what can be bought.
 */
export async function mergeCarts(guestId: string, userId: string) {
  await db.transaction(async (tx) => {
    const [guest] = await tx
      .select({ id: carts.id })
      .from(carts)
      .where(and(eq(carts.id, guestId), isNull(carts.userId)))
      .for('update');
    if (!guest) return;
    const [userCart] = await tx
      .select({ id: carts.id })
      .from(carts)
      .where(eq(carts.userId, userId))
      .for('update');
    if (!userCart) {
      await tx.update(carts).set({ userId }).where(eq(carts.id, guest.id));
      return;
    }

    const items = await tx
      .select({
        id: cartItems.id,
        variantId: cartItems.variantId,
        quantity: cartItems.quantity,
        stock: productVariants.stock,
      })
      .from(cartItems)
      .innerJoin(productVariants, eq(productVariants.id, cartItems.variantId))
      .where(eq(cartItems.cartId, guest.id));
    for (const item of items) {
      const line = await findLine(tx, userCart.id, { variantId: item.variantId });
      // A sold-out line keeps its quantity; the cart shows it as unavailable.
      const cap = maxQuantity(item.stock) || MAX_LINE_QUANTITY;
      const quantity = Math.min(item.quantity + (line?.quantity ?? 0), cap);
      if (line) {
        await tx.update(cartItems).set({ quantity }).where(eq(cartItems.id, line.id));
      } else {
        await tx
          .update(cartItems)
          .set({ cartId: userCart.id, quantity })
          .where(eq(cartItems.id, item.id));
      }
    }
    await tx.delete(carts).where(eq(carts.id, guest.id));
  });
}
