import { z } from 'zod';
import { uuidSchema } from '@/lib/validation';

export const wishlistProductSchema = z.object({ productId: uuidSchema });

export const moveToCartSchema = z.object({
  productId: uuidSchema,
  /** Needed when the product has more than one variant. */
  variantId: uuidSchema.optional(),
});
