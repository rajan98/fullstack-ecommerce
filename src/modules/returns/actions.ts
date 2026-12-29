'use server';

/** Return actions; all are off with features.returns. */
import { refresh, updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { NotFoundError } from '@/core/errors';
import type { Role } from '@/core/types';
import { defineAction } from '@/lib/action';
import { tags } from '@/lib/cache-tags';
import { canViewOrder } from '@/modules/orders/access';
import { GUEST_ACTOR } from '@/modules/orders/events';
import { findOrderByNumber } from '@/modules/orders/service';
import {
  createReturnSchema,
  refundReturnSchema,
  rejectReturnSchema,
  returnIdSchema,
  uploadPhotoSchema,
} from './schemas';
import * as service from './service';

const STAFF: Role[] = ['staff', 'admin'];
const feature = 'returns';

const audit = (action: string) => ({ action, entityType: 'return' });

async function viewableOrder(orderNumber: string) {
  const order = await findOrderByNumber(orderNumber);
  if (!order || !(await canViewOrder(order))) throw new NotFoundError('Order not found');
  return order;
}

export const uploadReturnPhotoAction = defineAction(
  { schema: uploadPhotoSchema, auth: 'public', feature },
  async ({ orderNumber, file }) => {
    const order = await viewableOrder(orderNumber);
    return { key: await service.uploadReturnPhoto(order.id, file) };
  },
);

export const createReturnAction = defineAction(
  { schema: createReturnSchema, auth: 'public', feature },
  async ({ orderNumber, ...input }, { user }) => {
    const order = await viewableOrder(orderNumber);
    await service.createReturnRequest(order, input, {
      userId: order.userId,
      actorId: user?.id ?? GUEST_ACTOR,
    });
    redirect(`/orders/${order.orderNumber}`);
  },
);

export const approveReturnAction = defineAction(
  { schema: returnIdSchema, auth: STAFF, feature, audit: audit('return.approve') },
  async ({ id }, { user }) => {
    await service.approveReturn(id, user!.id);
    updateTag(tags.catalog); // exchanges reserve stock
  },
);

export const rejectReturnAction = defineAction(
  { schema: rejectReturnSchema, auth: STAFF, feature, audit: audit('return.reject') },
  async ({ id, note }, { user }) => {
    await service.rejectReturn(id, note, user!.id);
    refresh();
  },
);

export const schedulePickupAction = defineAction(
  { schema: returnIdSchema, auth: STAFF, feature, audit: audit('return.schedule_pickup') },
  async ({ id }, { user }) => {
    await service.schedulePickup(id, user!.id);
    refresh();
  },
);

export const receiveReturnAction = defineAction(
  { schema: returnIdSchema, auth: STAFF, feature, audit: audit('return.receive') },
  async ({ id }, { user }) => {
    await service.markReturnReceived(id, user!.id);
    updateTag(tags.catalog);
  },
);

export const refundReturnAction = defineAction(
  { schema: refundReturnSchema, auth: ['admin'], feature, audit: audit('return.refund') },
  async ({ id, utr }, { user }) => {
    await service.refundReturn(id, { utr }, user!.id);
    refresh();
  },
);

export const completeExchangeAction = defineAction(
  { schema: returnIdSchema, auth: STAFF, feature, audit: audit('return.complete_exchange') },
  async ({ id }, { user }) => {
    await service.completeExchange(id, user!.id);
    refresh();
  },
);

export const closeReturnAction = defineAction(
  { schema: returnIdSchema, auth: STAFF, feature, audit: audit('return.close') },
  async ({ id }, { user }) => {
    await service.closeReturn(id, user!.id);
    refresh();
  },
);
