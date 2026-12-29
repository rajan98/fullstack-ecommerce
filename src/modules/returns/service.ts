/** Return and exchange requests: eligibility, the request and the admin workflow. */
import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, asc, count, desc, eq, inArray, isNull, ne, sql, sum } from 'drizzle-orm';
import { getStorage } from '@/adapters/storage';
import { config } from '@/config';
import { isEnabled } from '@/config/features';
import { ConflictError, NotFoundError, ValidationError } from '@/core/errors';
import { db, type Tx } from '@/db/client';
import {
  creditNotes,
  orderItems,
  orders,
  productImages,
  products,
  productVariants,
  returnItems,
  returnRequests,
} from '@/db/schema';
import { contains, paginate } from '@/lib/db-helpers';
import { processImageUpload } from '@/lib/images';
import type { ListParams } from '@/lib/list-params';
import { returnImageKey } from '@/lib/storage-keys';
import { announceRestock } from '@/modules/catalog/restock';
import { releaseStock, reserveStock } from '@/modules/catalog/stock';
import { COLOR, SIZE } from '@/modules/catalog/variants';
import { sendReturnUpdate } from '@/modules/notifications/send';
import { addOrderEvent } from '@/modules/orders/events';
import { remainingLines } from '@/modules/orders/invoice';
import { activeShipment, logEmail } from '@/modules/orders/notify';
import { creditedLines, refundOrder } from '@/modules/orders/refunds';
import { getOrder, nextOrderNumber, type OrderWithItems } from '@/modules/orders/service';
import { canTransition, type RequestType, type ReturnStatus } from './state';
import { returnDeadline } from './window';

export type ReturnOption = {
  orderItemId: string;
  name: string;
  details: string;
  imageKey: string | null;
  remaining: number;
  exchanges: { variantId: string; title: string }[];
};

/** Units that can't be returned again: in requests that weren't rejected, or refunded by hand. */
async function takenQuantities(orderId: string, executor: typeof db | Tx = db) {
  const [requested, refunds] = await Promise.all([
    executor
      .select({ orderItemId: returnItems.orderItemId, quantity: sum(returnItems.quantity) })
      .from(returnItems)
      .innerJoin(returnRequests, eq(returnRequests.id, returnItems.returnRequestId))
      .where(and(eq(returnRequests.orderId, orderId), ne(returnRequests.status, 'rejected')))
      .groupBy(returnItems.orderItemId),
    executor
      .select({ lines: creditNotes.lines })
      .from(creditNotes)
      .where(and(eq(creditNotes.orderId, orderId), isNull(creditNotes.returnRequestId))),
  ]);
  const taken = new Map(requested.map((row) => [row.orderItemId, Number(row.quantity)]));
  for (const line of refunds.flatMap((note) => note.lines)) {
    if (line.key && line.units) taken.set(line.key, (taken.get(line.key) ?? 0) + line.units);
  }
  return taken;
}

async function nonReturnable(productIds: string[]): Promise<Set<string>> {
  if (productIds.length === 0) return new Set();
  const rows = await db
    .select({ id: products.id })
    .from(products)
    .where(
      and(
        inArray(products.id, productIds),
        sql`${config.featureOptions.returns.nonReturnableTag} = any(${products.tags})`,
      ),
    );
  return new Set(rows.map((row) => row.id));
}

/** Other sizes or colors of the same product, at the same price, that are in stock. */
async function exchangeChoices(variantId: string) {
  const [current] = await db
    .select({ productId: productVariants.productId, price: productVariants.price })
    .from(productVariants)
    .where(eq(productVariants.id, variantId));
  if (!current) return [];
  const { trackStock, allowBackorder } = config.commerce.inventory;
  const rows = await db
    .select({
      variantId: productVariants.id,
      title: productVariants.title,
      stock: productVariants.stock,
    })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(
      and(
        eq(productVariants.productId, current.productId),
        eq(productVariants.price, current.price),
        eq(products.status, 'active'),
        ne(productVariants.id, variantId),
      ),
    )
    .orderBy(asc(productVariants.position));
  return rows
    .filter((row) => !trackStock || allowBackorder || row.stock > 0)
    .map(({ variantId, title }) => ({ variantId, title }));
}

/** What can still be returned from an order, and until when. */
export async function getReturnOptions(order: OrderWithItems, now = new Date()) {
  const closed = { deadline: null, items: [] as ReturnOption[] };
  // Exchange replacements are handled by hand.
  if (!isEnabled('returns') || order.status !== 'delivered') return closed;
  if (order.paymentProvider === 'exchange') return closed;
  const shipment = await activeShipment(order.id);
  if (!shipment?.deliveredAt) return closed;
  const deadline = returnDeadline(shipment.deliveredAt, config.featureOptions.returns.windowDays);
  if (now >= deadline) return closed;

  const [taken, blocked] = await Promise.all([
    takenQuantities(order.id),
    nonReturnable(order.items.flatMap((item) => item.productId ?? [])),
  ]);
  const eligible = order.items.filter(
    (item) =>
      !(item.productId && blocked.has(item.productId)) && item.quantity > (taken.get(item.id) ?? 0),
  );
  const items = await Promise.all(
    eligible.map(async (item) => ({
      orderItemId: item.id,
      name: item.productName,
      details: [item.color, item.size].filter(Boolean).join(' · '),
      imageKey: item.imageKey,
      remaining: item.quantity - (taken.get(item.id) ?? 0),
      exchanges:
        config.featureOptions.returns.allowExchange && item.variantId
          ? await exchangeChoices(item.variantId)
          : [],
    })),
  );
  return { deadline, items };
}

/** Resize, strip metadata and store a photo privately; returns its key. */
export async function uploadReturnPhoto(orderId: string, file: File): Promise<string> {
  const image = await processImageUpload(file);
  const key = returnImageKey(orderId, image.extension);
  await getStorage().upload({
    key,
    body: image.body,
    contentType: image.contentType,
    visibility: 'private',
  });
  return key;
}

export type NewReturn = {
  type: RequestType;
  items: { orderItemId: string; quantity: number; exchangeVariantId?: string }[];
  reason: string;
  comment: string;
  imageKeys: string[];
};

export async function createReturnRequest(
  order: OrderWithItems,
  input: NewReturn,
  actor: { userId: string | null; actorId: string },
): Promise<string> {
  const { reasons, allowExchange } = config.featureOptions.returns;
  if (!reasons.includes(input.reason)) throw new ValidationError('Choose a reason');
  if (input.type === 'exchange' && !allowExchange) {
    throw new ValidationError('Exchanges are not offered');
  }
  if (!input.imageKeys.every((key) => key.startsWith(`returns/${order.id}/`))) {
    throw new ValidationError('Upload the photos again');
  }
  if (new Set(input.items.map((i) => i.orderItemId)).size !== input.items.length) {
    throw new ValidationError('List each item once');
  }
  const options = await getReturnOptions(order);
  for (const item of input.items) {
    const option = options.items.find((o) => o.orderItemId === item.orderItemId);
    if (!option || item.quantity > option.remaining) {
      throw new ValidationError('This item can’t be returned any more');
    }
    if (
      input.type === 'exchange' &&
      !option.exchanges.some((e) => e.variantId === item.exchangeVariantId)
    ) {
      throw new ValidationError(`Choose a replacement for ${option.name}`);
    }
  }

  const id = await db.transaction(async (tx) => {
    // Two submits at once can't return the same unit twice.
    await tx.select({ id: orders.id }).from(orders).where(eq(orders.id, order.id)).for('update');
    const taken = await takenQuantities(order.id, tx);
    for (const item of input.items) {
      const bought = order.items.find((i) => i.id === item.orderItemId)!.quantity;
      if (item.quantity + (taken.get(item.orderItemId) ?? 0) > bought) {
        throw new ConflictError('A request for this item already exists');
      }
    }
    const [request] = await tx
      .insert(returnRequests)
      .values({
        orderId: order.id,
        userId: actor.userId,
        type: input.type,
        reason: input.reason,
        comment: input.comment || null,
        imageKeys: input.imageKeys,
      })
      .returning({ id: returnRequests.id });
    await tx.insert(returnItems).values(
      input.items.map((item) => ({
        returnRequestId: request!.id,
        orderItemId: item.orderItemId,
        quantity: item.quantity,
        exchangeVariantId: input.type === 'exchange' ? item.exchangeVariantId : null,
      })),
    );
    await addOrderEvent(
      {
        orderId: order.id,
        type: 'return',
        message: `${input.type === 'exchange' ? 'Exchange' : 'Return'} requested: ${input.reason}`,
        actorId: actor.actorId,
      },
      tx,
    );
    return request!.id;
  });

  await logEmail(
    order,
    'return requested',
    sendReturnUpdate(order, `We got your ${input.type} request`, [
      'Our team will review it within 2 business days.',
    ]),
  );
  return id;
}

// ── Admin workflow ───────────────────────────────────────────────────

export async function getReturn(id: string) {
  const request = await db.query.returnRequests.findFirst({
    where: eq(returnRequests.id, id),
    with: { items: { with: { orderItem: true } } },
  });
  if (!request) throw new NotFoundError('Return request not found');
  return request;
}
export type ReturnDetail = Awaited<ReturnType<typeof getReturn>>;

/** Move a request forward in one transaction, with a timeline entry. */
async function advance(
  tx: Tx,
  id: string,
  to: ReturnStatus,
  actorId: string,
  message: string,
  changes: Partial<typeof returnRequests.$inferInsert> = {},
) {
  const [request] = await tx
    .select()
    .from(returnRequests)
    .where(eq(returnRequests.id, id))
    .for('update');
  if (!request) throw new NotFoundError('Return request not found');
  if (!canTransition(request.status, to, request.type)) {
    throw new ConflictError(`This request can't move from ${request.status} to ${to}`);
  }
  await tx
    .update(returnRequests)
    .set({ ...changes, status: to })
    .where(eq(returnRequests.id, id));
  await addOrderEvent({ orderId: request.orderId, type: 'return', message, actorId }, tx);
  return request;
}

async function notify(orderId: string, heading: string, lines: string[]) {
  const order = await getOrder(orderId);
  await logEmail(order, 'return update', sendReturnUpdate(order, heading, lines));
}

/** Approve; an exchange reserves the replacement stock now. */
export async function approveReturn(id: string, actorId: string) {
  const detail = await getReturn(id);
  const request = await db.transaction(async (tx) => {
    const found = await advance(tx, id, 'approved', actorId, 'Return request approved');
    if (found.type === 'exchange') {
      await reserveStock(
        tx,
        detail.items.flatMap((item) =>
          item.exchangeVariantId
            ? [
                {
                  variantId: item.exchangeVariantId,
                  quantity: item.quantity,
                  name: item.orderItem.productName,
                },
              ]
            : [],
        ),
        found.orderId,
      );
    }
    return found;
  });
  await notify(request.orderId, `Your ${request.type} was approved`, [
    'We will arrange a pickup. Please keep the items unused, with their tags and packaging.',
  ]);
}

export async function rejectReturn(id: string, note: string, actorId: string) {
  const request = await db.transaction((tx) =>
    advance(tx, id, 'rejected', actorId, `Return request rejected: ${note}`, { adminNote: note }),
  );
  await notify(request.orderId, `We couldn’t accept your ${request.type}`, [note]);
}

export async function schedulePickup(id: string, actorId: string) {
  await db.transaction((tx) =>
    advance(tx, id, 'pickup_scheduled', actorId, 'Return pickup scheduled'),
  );
}

/** The parcel arrived: put the returned units back in stock. */
export async function markReturnReceived(id: string, actorId: string) {
  const detail = await getReturn(id);
  const lines = detail.items.flatMap(({ orderItem, quantity }) =>
    orderItem.variantId ? [{ variantId: orderItem.variantId, quantity }] : [],
  );
  await db.transaction(async (tx) => {
    const request = await advance(tx, id, 'received', actorId, 'Returned items received');
    await releaseStock(tx, lines, request.orderId, 'return');
  });
  await announceRestock(lines.map((line) => line.variantId));
}

/** Refund the returned units (shipping is not refunded) with a credit note. */
export async function refundReturn(id: string, { utr }: { utr?: string }, actorId: string) {
  const request = await getReturn(id);
  if (!canTransition(request.status, 'refunded', request.type)) {
    throw new ConflictError('Only received returns can be refunded');
  }
  const order = await getOrder(request.orderId);
  const markRefunded = (tx: Tx, amount: number, message: string) =>
    advance(tx, id, 'refunded', actorId, message, {
      refundAmount: amount,
      refundMethod: order.paymentProvider === 'cod' ? 'bank' : 'original',
    });

  // Skip what was already refunded by hand; if nothing is left, only the request moves on.
  const left = remainingLines(order, await creditedLines(order.id));
  const items = request.items.flatMap(({ orderItemId, quantity }) => {
    const line = left.find((l) => l.key === orderItemId);
    const units = Math.min(quantity, line?.unitsLeft ?? 0);
    return units > 0 && line!.lineTotal > 0 ? [{ orderItemId, quantity: units }] : [];
  });
  if (items.length === 0) {
    await db.transaction((tx) => markRefunded(tx, 0, 'Return closed: already refunded'));
    return;
  }
  await refundOrder(order.id, {
    items,
    reason: `Return: ${request.reason}`,
    returnRequestId: id,
    utr,
    actorId,
    // Checked under the order lock before any money moves, so two clicks refund once.
    check: async (tx) => {
      const [current] = await tx
        .select({ status: returnRequests.status })
        .from(returnRequests)
        .where(eq(returnRequests.id, id))
        .for('update');
      if (current?.status !== 'received') {
        throw new ConflictError('This return was already refunded');
      }
    },
    apply: async (tx, amount) => {
      await markRefunded(tx, amount, 'Return refunded');
    },
  });
}

async function replacementItems(tx: Tx, request: ReturnDetail) {
  const variantIds = request.items.flatMap((item) => item.exchangeVariantId ?? []);
  const variants = await tx
    .select({
      id: productVariants.id,
      title: productVariants.title,
      sku: productVariants.sku,
      optionValues: productVariants.optionValues,
      productId: products.id,
      productName: products.name,
    })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(inArray(productVariants.id, variantIds));
  const images = await tx
    .select({
      productId: productImages.productId,
      color: productImages.color,
      key: productImages.storageKey,
    })
    .from(productImages)
    .where(
      inArray(
        productImages.productId,
        variants.map((v) => v.productId),
      ),
    )
    .orderBy(asc(productImages.position));

  return request.items.map((item) => {
    const variant = variants.find((v) => v.id === item.exchangeVariantId);
    if (!variant) throw new ConflictError('A replacement product no longer exists');
    const color = variant.optionValues[COLOR] ?? null;
    const own = images.filter((i) => i.productId === variant.productId);
    return {
      productId: variant.productId,
      variantId: variant.id,
      productName: variant.productName,
      variantTitle: variant.title,
      color,
      size: variant.optionValues[SIZE] ?? null,
      sku: variant.sku,
      imageKey: (own.find((i) => i.color === color) ?? own[0])?.key ?? item.orderItem.imageKey,
      hsnCode: item.orderItem.hsnCode,
      quantity: item.quantity,
      taxRateBps: 0,
    };
  });
}

const NO_TAX = {
  taxableValue: 0,
  rateBps: 0,
  taxAmount: 0,
  cgst: 0,
  sgst: 0,
  igst: 0,
  lineTotal: 0,
};

/** Create the zero-value order that sends the replacements (stock was reserved at approval). */
export async function completeExchange(id: string, actorId: string): Promise<string> {
  const request = await getReturn(id);
  const original = await getOrder(request.orderId);

  return db.transaction(async (tx) => {
    await advance(tx, id, 'exchanged', actorId, 'Exchange accepted');
    const items = await replacementItems(tx, request);
    const orderNumber = await nextOrderNumber(tx);
    const [replacement] = await tx
      .insert(orders)
      .values({
        orderNumber,
        checkoutAttemptId: randomUUID(),
        userId: original.userId,
        email: original.email,
        phone: original.phone,
        status: 'confirmed',
        paymentStatus: 'paid',
        paymentProvider: 'exchange',
        currency: original.currency,
        pricesIncludeTax: original.pricesIncludeTax,
        chargeTaxes: { shipping: NO_TAX, codFee: NO_TAX },
        shippingAddress: original.shippingAddress,
        billingAddress: original.billingAddress,
        shippingMethod: { ...original.shippingMethod, amount: 0 },
        placeOfSupply: original.placeOfSupply,
        sellerGstin: original.sellerGstin,
        customerGstin: original.customerGstin,
      })
      .returning({ id: orders.id });
    await tx
      .insert(orderItems)
      .values(items.map((item) => ({ ...item, orderId: replacement!.id })));
    await tx
      .update(returnRequests)
      .set({ replacementOrderId: replacement!.id })
      .where(eq(returnRequests.id, id));
    await addOrderEvent(
      {
        orderId: replacement!.id,
        type: 'status_changed',
        toStatus: 'confirmed',
        message: `Replacement for order ${original.orderNumber}`,
        actorId,
      },
      tx,
    );
    await addOrderEvent(
      {
        orderId: original.id,
        type: 'return',
        message: `Exchange sent as order ${orderNumber}`,
        actorId,
      },
      tx,
    );
    return replacement!.id;
  });
}

export async function closeReturn(id: string, actorId: string) {
  await db.transaction((tx) => advance(tx, id, 'closed', actorId, 'Return closed'));
}

// ── Lists ────────────────────────────────────────────────────────────

export function listReturns(
  params: ListParams<'createdAt'>,
  { status, type }: { status?: ReturnStatus; type?: RequestType } = {},
) {
  const where = and(
    params.q ? contains(orders.orderNumber, params.q) : undefined,
    status && eq(returnRequests.status, status),
    type && eq(returnRequests.type, type),
  );
  return paginate(
    params,
    (limit, offset) =>
      db
        .select({
          id: returnRequests.id,
          type: returnRequests.type,
          status: returnRequests.status,
          reason: returnRequests.reason,
          createdAt: returnRequests.createdAt,
          orderNumber: orders.orderNumber,
          email: orders.email,
        })
        .from(returnRequests)
        .innerJoin(orders, eq(orders.id, returnRequests.orderId))
        .where(where)
        .orderBy(
          params.dir === 'asc' ? asc(returnRequests.createdAt) : desc(returnRequests.createdAt),
        )
        .limit(limit)
        .offset(offset),
    async () =>
      (
        await db
          .select({ n: count() })
          .from(returnRequests)
          .innerJoin(orders, eq(orders.id, returnRequests.orderId))
          .where(where)
      )[0]!.n,
  );
}

export async function listOrderReturns(orderId: string) {
  return db.query.returnRequests.findMany({
    where: eq(returnRequests.orderId, orderId),
    with: { items: { with: { orderItem: true } } },
    orderBy: desc(returnRequests.createdAt),
  });
}

export async function listCustomerReturns(userId: string) {
  return db.query.returnRequests.findMany({
    where: eq(returnRequests.userId, userId),
    with: { items: { with: { orderItem: true } }, order: true },
    orderBy: desc(returnRequests.createdAt),
  });
}

export async function countRequestedReturns(): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(returnRequests)
    .where(eq(returnRequests.status, 'requested'));
  return row!.n;
}

/** Replacement variant names by id. */
export async function exchangeTitles(variantIds: string[]): Promise<Map<string, string>> {
  if (variantIds.length === 0) return new Map();
  const rows = await db
    .select({ id: productVariants.id, title: productVariants.title })
    .from(productVariants)
    .where(inArray(productVariants.id, variantIds));
  return new Map(rows.map((row) => [row.id, row.title]));
}

/** Short-lived links to the private photos. */
export async function photoUrls(keys: string[]): Promise<string[]> {
  return Promise.all(keys.map((key) => getStorage().getSignedUrl(key, 600)));
}
