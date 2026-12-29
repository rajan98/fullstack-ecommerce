/** Shared Zod schemas for forms and actions. Usage: z.object({ email: emailSchema, price: moneyInputSchema }) */
import { z } from 'zod';
import { config } from '@/config';
import { fromMinor, toMinor } from './money';

/** Trimmed, lower-cased email address. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email'));

/** Database record id. */
export const uuidSchema = z.uuid('Invalid id');

/** Money typed by a user ("₹1,299.50") converted to minor units (129950). */
export const moneyInputSchema = z.string().transform((value, ctx) => {
  const cleaned = value.replace(/[\p{Sc},\s]/gu, '');
  const decimals = String(fromMinor(1, config.localization.currency)).split('.')[1]?.length ?? 0;
  const match = /^\d+(?:\.(\d+))?$/.exec(cleaned);
  if (!match || (match[1]?.length ?? 0) > decimals) {
    ctx.addIssue({ code: 'custom', message: 'Enter a valid amount' });
    return z.NEVER;
  }
  return toMinor(Number(cleaned));
});

/** List paging from URL search params. */
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
