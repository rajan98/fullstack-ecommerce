'use server';

import { refresh } from 'next/cache';
import { defineAction } from '@/lib/action';
import { getCurrentCartId } from '@/modules/cart/identity';
import { moveToCartSchema, wishlistProductSchema } from './schemas';
import { moveToCart, removeFromWishlist, toggleWishlist } from './service';

export const toggleWishlistAction = defineAction(
  { schema: wishlistProductSchema, feature: 'wishlist' },
  async ({ productId }, { user }) => {
    const saved = await toggleWishlist(user!.id, productId);
    refresh(); // hearts and the header count
    return { saved };
  },
);

export const removeFromWishlistAction = defineAction(
  { schema: wishlistProductSchema, feature: 'wishlist' },
  async ({ productId }, { user }) => {
    await removeFromWishlist(user!.id, productId);
    refresh();
  },
);

export const moveToCartAction = defineAction(
  { schema: moveToCartSchema, feature: 'wishlist' },
  async (input, { user }) => {
    await moveToCart(user!.id, await getCurrentCartId({ create: true }), input);
    refresh();
  },
);
