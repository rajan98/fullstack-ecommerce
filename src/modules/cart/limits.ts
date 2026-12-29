/** Cart quantity limits from the store's stock settings. */
import { config } from '@/config';

export const MAX_LINE_QUANTITY = 99;
export const MAX_CART_LINES = 50;

/** The most of one variant a cart may hold; 0 means sold out. */
export function maxQuantity(stock: number, inventory = config.commerce.inventory): number {
  if (!inventory.trackStock || inventory.allowBackorder) return MAX_LINE_QUANTITY;
  return Math.max(0, Math.min(stock, MAX_LINE_QUANTITY));
}
