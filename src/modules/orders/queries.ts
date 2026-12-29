/** Order lists and details for the admin and the buyer's account. */
import 'server-only';
import { and, asc, count, desc, eq, gte, inArray, lt, or, sql, type SQL } from 'drizzle-orm';
import { db } from '@/db/client';
import { creditNotes, orderEvents, orders, payments, shipments, user } from '@/db/schema';
import { addDaysInTz, startOfDayInTz } from '@/lib/datetime';
import { contains, paginate } from '@/lib/db-helpers';
import type { ListParams } from '@/lib/list-params';
import type { PaymentMethodId } from '@/config/schema';
import { GUEST_ACTOR } from './events';
import type { OrderStatus, PaymentStatus } from './state';

export type OrderFilters = {
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethodId;
  /** Calendar days (YYYY-MM-DD) in the store time zone, inclusive. */
  from?: string;
  to?: string;
};

const listColumns = {
  id: orders.id,
  orderNumber: orders.orderNumber,
  placedAt: orders.placedAt,
  name: sql<string>`${orders.shippingAddress}->>'fullName'`,
  email: orders.email,
  status: orders.status,
  paymentStatus: orders.paymentStatus,
  paymentProvider: orders.paymentProvider,
  total: orders.total,
};

/** The start of a calendar day in the store time zone (noon UTC avoids date shifts). */
const dayStart = (day: string) => startOfDayInTz(new Date(`${day}T12:00:00Z`));

export function listOrders(
  params: ListParams<'placedAt' | 'total' | 'orderNumber'>,
  { status, paymentStatus, paymentMethod, from, to }: OrderFilters = {},
) {
  const search: SQL | undefined = params.q
    ? or(
        contains(orders.orderNumber, params.q),
        contains(orders.email, params.q),
        contains(orders.phone, params.q),
      )
    : undefined;
  const where = and(
    search,
    status && eq(orders.status, status),
    paymentStatus && eq(orders.paymentStatus, paymentStatus),
    paymentMethod && eq(orders.paymentProvider, paymentMethod),
    from ? gte(orders.placedAt, dayStart(from)) : undefined,
    to ? lt(orders.placedAt, addDaysInTz(dayStart(to), 1)) : undefined,
  );
  const column = orders[params.sort];
  return paginate(
    params,
    (limit, offset) =>
      db
        .select(listColumns)
        .from(orders)
        .where(where)
        .orderBy(params.dir === 'asc' ? asc(column) : desc(column), desc(orders.id))
        .limit(limit)
        .offset(offset),
    async () => (await db.select({ n: count() }).from(orders).where(where))[0]!.n,
  );
}

/** Orders waiting to be packed or shipped (admin badge). */
export async function countOrdersToShip(): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(orders)
    .where(inArray(orders.status, ['confirmed', 'processing']));
  return row!.n;
}

export async function listCustomerOrders(userId: string, limit = 50) {
  return db.query.orders.findMany({
    where: eq(orders.userId, userId),
    with: { items: true },
    orderBy: desc(orders.placedAt),
    limit,
  });
}

/** Timeline entries with the actor's name. */
export async function getOrderEvents(orderId: string) {
  const rows = await db
    .select({
      id: orderEvents.id,
      type: orderEvents.type,
      toStatus: orderEvents.toStatus,
      message: orderEvents.message,
      actorId: orderEvents.actorId,
      actorName: user.name,
      createdAt: orderEvents.createdAt,
    })
    .from(orderEvents)
    .leftJoin(user, eq(user.id, orderEvents.actorId))
    .where(eq(orderEvents.orderId, orderId))
    .orderBy(asc(orderEvents.createdAt));
  return rows.map(({ actorId, actorName, ...event }) => ({
    ...event,
    actor:
      actorName ?? (actorId === GUEST_ACTOR ? 'Customer' : actorId ? 'Deleted user' : 'System'),
  }));
}
export type OrderEvent = Awaited<ReturnType<typeof getOrderEvents>>[number];

/** Payments, shipments, credit notes and timeline of one order. */
export async function getOrderRecords(orderId: string) {
  const [paymentRows, shipmentRows, noteRows, events] = await Promise.all([
    db
      .select()
      .from(payments)
      .where(eq(payments.orderId, orderId))
      .orderBy(desc(payments.createdAt)),
    db
      .select()
      .from(shipments)
      .where(eq(shipments.orderId, orderId))
      .orderBy(desc(shipments.createdAt)),
    db
      .select()
      .from(creditNotes)
      .where(eq(creditNotes.orderId, orderId))
      .orderBy(asc(creditNotes.createdAt)),
    getOrderEvents(orderId),
  ]);
  return { payments: paymentRows, shipments: shipmentRows, creditNotes: noteRows, events };
}

export async function getCreditNote(orderId: string, noteId: string) {
  const [note] = await db
    .select()
    .from(creditNotes)
    .where(and(eq(creditNotes.orderId, orderId), eq(creditNotes.id, noteId)));
  return note ?? null;
}
