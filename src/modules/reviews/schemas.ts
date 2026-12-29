import { z } from 'zod';
import { uuidSchema } from '@/lib/validation';
import { REVIEW_FITS } from './labels';

export const reviewSchema = z.object({
  productId: uuidSchema,
  rating: z.coerce
    .number({ error: 'Choose a rating' })
    .int()
    .min(1, 'Choose a rating')
    .max(5, 'Choose a rating'),
  title: z.string().trim().min(1, 'Add a headline').max(100, 'Use at most 100 characters'),
  body: z
    .string()
    .trim()
    .min(10, 'Write at least 10 characters')
    .max(2000, 'Use at most 2000 characters'),
  fit: z
    .union([z.literal(''), z.enum(REVIEW_FITS)])
    .optional()
    .transform((fit) => fit || undefined),
});

export type ReviewInput = z.output<typeof reviewSchema>;

export const reviewIdSchema = z.object({ id: uuidSchema });

export const moderateReviewSchema = z.object({
  id: uuidSchema,
  status: z.enum(['approved', 'rejected']),
});
