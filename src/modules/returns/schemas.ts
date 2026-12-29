/** Input of the return actions and forms. */
import { z } from 'zod';
import { uuidSchema } from '@/lib/validation';
import { RETURN_TYPES } from './state';

export const MAX_RETURN_PHOTOS = 3;

export const createReturnSchema = z.object({
  orderNumber: z.string().min(1).max(30),
  type: z.enum(RETURN_TYPES),
  items: z
    .array(
      z.object({
        orderItemId: uuidSchema,
        quantity: z.number().int().positive(),
        exchangeVariantId: uuidSchema.optional(),
      }),
    )
    .min(1, 'Choose at least one item')
    .max(50),
  reason: z.string().min(1, 'Choose a reason'),
  comment: z.string().trim().max(500, 'Use at most 500 characters').default(''),
  imageKeys: z.array(z.string().max(200)).max(MAX_RETURN_PHOTOS).default([]),
});

export const uploadPhotoSchema = z
  .instanceof(FormData)
  .transform((data) => ({ file: data.get('file'), orderNumber: data.get('orderNumber') }))
  .pipe(
    z.object({
      file: z.instanceof(File, { error: 'Choose an image' }),
      orderNumber: z.string().min(1).max(30),
    }),
  );

export const returnIdSchema = z.object({ id: uuidSchema });
export const rejectReturnSchema = z.object({
  id: uuidSchema,
  note: z.string().trim().min(1, 'Tell the buyer why').max(300),
});
export const refundReturnSchema = z.object({
  id: uuidSchema,
  utr: z.string().trim().max(50).optional(),
});
