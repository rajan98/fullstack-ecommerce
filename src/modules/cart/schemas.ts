/** Zod schemas of the cart actions. */
import { z } from 'zod';
import { uuidSchema } from '@/lib/validation';
import { MAX_LINE_QUANTITY } from './limits';

const quantity = z.number().int().max(MAX_LINE_QUANTITY, `At most ${MAX_LINE_QUANTITY}`);

export const addToCartSchema = z.object({ variantId: uuidSchema, quantity: quantity.min(1) });
export const updateCartItemSchema = z.object({ lineId: uuidSchema, quantity: quantity.min(0) });
export const changeCartItemSizeSchema = z.object({ lineId: uuidSchema, variantId: uuidSchema });
export const removeCartItemSchema = z.object({ lineId: uuidSchema });
