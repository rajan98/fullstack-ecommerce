/** Writes to the order timeline. */
import 'server-only';
import { db, type Tx } from '@/db/client';
import { orderEvents } from '@/db/schema';

export type NewOrderEvent = typeof orderEvents.$inferInsert;

/** A guest acting on their own order; staff and signed-in buyers are recorded by user id. */
export const GUEST_ACTOR = 'customer';

export async function addOrderEvent(event: NewOrderEvent, executor: typeof db | Tx = db) {
  await executor.insert(orderEvents).values(event);
}
