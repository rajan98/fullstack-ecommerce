import { z } from 'zod';
import { emailSchema, honeypotSchema, slugSchema, uuidSchema } from '@/lib/validation';

const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`);

export const pageSchema = z.object({
  title: text(120).min(1, 'Enter a title'),
  slug: slugSchema,
  body: text(50_000).min(1, 'Write the page'),
  isPublished: z.boolean(),
  showInFooter: z.boolean(),
  seoTitle: text(70),
  seoDescription: text(160),
});

export type PageData = z.output<typeof pageSchema>;

export const pageUpdateSchema = pageSchema.extend({ id: uuidSchema });
export const pageIdSchema = z.object({ id: uuidSchema });

export const contactSchema = z.object({
  name: text(80).min(1, 'Enter your name'),
  email: emailSchema,
  subject: text(120).min(1, 'Add a subject'),
  message: text(4000).min(10, 'Write at least 10 characters'),
  website: honeypotSchema,
});
