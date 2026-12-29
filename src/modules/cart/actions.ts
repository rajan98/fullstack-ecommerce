'use server';

/**
 * Cart mutations, public because guests shop too: each one acts only on the caller's own cart
 * (cookie or session). refresh() re-renders the page, including the header badge.
 */
import { refresh } from 'next/cache';
import { NotFoundError } from '@/core/errors';
import { defineAction } from '@/lib/action';
import { getCurrentCartId } from './identity';
import {
  addToCartSchema,
  changeCartItemSizeSchema,
  removeCartItemSchema,
  updateCartItemSchema,
} from './schemas';
import * as service from './service';

async function existingCart(): Promise<string> {
  const cartId = await getCurrentCartId();
  if (!cartId) throw new NotFoundError('Your cart is empty');
  return cartId;
}

async function updated(cartId: string) {
  refresh();
  return service.getCartView(cartId);
}

export const addToCartAction = defineAction(
  { schema: addToCartSchema, auth: 'public' },
  async ({ variantId, quantity }) => {
    const cartId = await getCurrentCartId({ create: true });
    await service.addItem(cartId, variantId, quantity);
    return updated(cartId);
  },
);

export const updateCartItemAction = defineAction(
  { schema: updateCartItemSchema, auth: 'public' },
  async ({ lineId, quantity }) => {
    const cartId = await existingCart();
    await service.updateQuantity(cartId, lineId, quantity);
    return updated(cartId);
  },
);

export const changeCartItemSizeAction = defineAction(
  { schema: changeCartItemSizeSchema, auth: 'public' },
  async ({ lineId, variantId }) => {
    const cartId = await existingCart();
    await service.changeVariant(cartId, lineId, variantId);
    return updated(cartId);
  },
);

export const removeCartItemAction = defineAction(
  { schema: removeCartItemSchema, auth: 'public' },
  async ({ lineId }) => {
    const cartId = await existingCart();
    await service.removeItem(cartId, lineId);
    return updated(cartId);
  },
);
