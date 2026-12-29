/** Input of the courier actions. */
import { z } from 'zod';
import { uuidSchema } from '@/lib/validation';

export const orderCourierSchema = z.object({
  orderId: uuidSchema,
  /** A quote's id; "" means the preferred courier. */
  courierId: z
    .string()
    .regex(/^\d*$/, 'Choose a courier')
    .transform((id) => id || null)
    .optional(),
});

export const bulkOrdersSchema = z.object({
  orderIds: z.array(uuidSchema).min(1, 'Choose at least one order').max(20),
});

export const shipmentIdSchema = z.object({ shipmentId: uuidSchema });

export const shipmentIdsSchema = z.object({
  shipmentIds: z.array(uuidSchema).min(1, 'Select shipments').max(50),
});
