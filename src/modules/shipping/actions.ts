'use server';

/** Courier actions for staff (the order page and /admin/shipments). */
import { refresh } from 'next/cache';
import { AppError, ConflictError } from '@/core/errors';
import type { Role } from '@/core/types';
import { defineAction } from '@/lib/action';
import {
  bulkOrdersSchema,
  orderCourierSchema,
  shipmentIdSchema,
  shipmentIdsSchema,
} from './schemas';
import { bookShipment, cancelShipment, schedulePickup } from './shipments';

const STAFF: Role[] = ['staff', 'admin'];

// Courier calls can partly succeed, so failures are audited too.
const audit = (action: string) => ({ action, entityType: 'shipment', partial: true });

/** Run one at a time (courier APIs are rate limited) and report every failure together. */
async function each(ids: string[], task: (id: string) => Promise<void>) {
  const failures: string[] = [];
  for (const id of ids) {
    try {
      await task(id);
    } catch (error) {
      failures.push(error instanceof AppError ? error.message : 'Unexpected error');
    }
  }
  refresh();
  if (failures.length) {
    throw new ConflictError(
      `${ids.length - failures.length} of ${ids.length} done. ${[...new Set(failures)].join(' · ')}`,
    );
  }
}

export const bookShipmentAction = defineAction(
  { schema: orderCourierSchema, auth: STAFF, audit: audit('shipment.book') },
  async ({ orderId, courierId }, { user }) => {
    try {
      await bookShipment(orderId, { courierId }, user!.id);
    } finally {
      refresh(); // the failure is noted on the order too
    }
  },
);

export const bookShipmentsAction = defineAction(
  { schema: bulkOrdersSchema, auth: STAFF, audit: audit('shipment.book_many') },
  async ({ orderIds }, { user }) => {
    await each(orderIds, (id) => bookShipment(id, {}, user!.id));
  },
);

export const schedulePickupsAction = defineAction(
  { schema: shipmentIdsSchema, auth: STAFF, audit: audit('shipment.schedule_pickup') },
  async ({ shipmentIds }, { user }) => {
    await each(shipmentIds, (id) => schedulePickup(id, user!.id));
  },
);

export const cancelShipmentAction = defineAction(
  { schema: shipmentIdSchema, auth: STAFF, audit: audit('shipment.cancel') },
  async ({ shipmentId }, { user }) => {
    await cancelShipment(shipmentId, user!.id);
    refresh();
  },
);
