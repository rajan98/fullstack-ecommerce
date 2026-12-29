/** Input of the order actions and forms. */
import { z } from 'zod';
import { uuidSchema } from '@/lib/validation';

const required = (message: string, max: number) =>
  z.string().trim().min(1, message).max(max, `Use at most ${max} characters`);

export const orderIdSchema = z.object({ orderId: uuidSchema });

export const trackingSchema = z.object({
  orderId: uuidSchema,
  carrier: required('Enter the courier', 60),
  trackingNumber: required('Enter the tracking number', 60),
  trackingUrl: z
    .union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Enter a full link' })])
    .default('')
    .transform((url) => url || undefined),
});

export const cancelSchema = z.object({
  orderId: uuidSchema,
  reason: required('Give a reason', 200),
});

export const noteSchema = z.object({ orderId: uuidSchema, message: required('Write a note', 500) });

export const refundSchema = z.object({
  orderId: uuidSchema,
  /** Paise; omit to refund everything left. */
  amount: z.number().int().positive().optional(),
  items: z
    .array(z.object({ orderItemId: uuidSchema, quantity: z.number().int().positive() }))
    .min(1, 'Choose the items to refund')
    .max(100)
    .optional(),
  includeShipping: z.boolean().default(false),
  reason: required('Give a reason', 200),
  utr: z.string().trim().max(50).optional(),
});

export const orderNumberSchema = z.object({ orderNumber: z.string().trim().min(1).max(30) });

export const lookupSchema = z.object({
  orderNumber: required('Enter your order number', 30),
  contact: required('Enter the email or mobile used for the order', 100),
});
