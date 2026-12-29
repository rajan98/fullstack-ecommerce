import { z } from 'zod';
import { emailSchema, uuidSchema } from '@/lib/validation';

export const backInStockSchema = z.object({
  variantId: uuidSchema,
  email: emailSchema,
  /** Honeypot: hidden from people, filled in by bots. */
  website: z.string().max(200).optional(),
});
