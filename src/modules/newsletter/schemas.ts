import { z } from 'zod';
import { emailSchema, honeypotSchema } from '@/lib/validation';

export const subscribeSchema = z.object({
  email: emailSchema,
  website: honeypotSchema,
});

export const newsletterTokenSchema = z.object({ token: z.string().min(20).max(100) });
