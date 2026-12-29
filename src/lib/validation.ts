/** Shared Zod schemas for forms and actions. Usage: z.object({ email: emailSchema, price: moneyInputSchema }) */
import { z } from 'zod';
import { config } from '@/config';
import { getStateByGstCode } from './india/states';
import { gstinSchema, normalizeMobile, pincodeSchema } from './india/validators';
import { fromMinor, toMinor } from './money';

/** Trimmed, lower-cased email address. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email'));

/** Database record id. */
/** A trimmed string with a length limit and a readable message. */
export const trimmedText = (max: number) =>
  z.string().trim().max(max, `Use at most ${max} characters`);

export const uuidSchema = z.uuid('Invalid id');

/** A field hidden from people that bots fill in; pair it with the `Honeypot` input. */
export const honeypotSchema = z.string().max(200).optional();

/** A URL path segment, e.g. "men-t-shirts". */
export const slugSchema = z
  .string()
  .trim()
  .min(1, 'Enter a slug')
  .max(80, 'Use at most 80 characters')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and "-"');

/** Largest accepted image upload (checked in the browser and on the server). */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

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

const isIndia = () => config.localization.country === 'IN';

const requiredText = (message: string, max = 100) =>
  z.string().trim().min(1, message).max(max, `Use at most ${max} characters`);
const optionalText = (max = 100) =>
  z.string().trim().max(max, `Use at most ${max} characters`).default('');

/** Required phone number; Indian mobiles are normalised to +91XXXXXXXXXX. */
export const phoneSchema = z.string().transform((value, ctx) => {
  const phone = isIndia()
    ? normalizeMobile(value)
    : /^\+?[\d\s-]{6,20}$/.test(value.trim())
      ? value.trim()
      : null;
  if (!phone) {
    ctx.addIssue({ code: 'custom', message: 'Enter a valid 10-digit mobile number' });
    return z.NEVER;
  }
  return phone;
});

/** Phone that may be left empty. */
export const optionalPhoneSchema = z.union([z.literal(''), phoneSchema], {
  error: 'Enter a valid 10-digit mobile number',
});

/** Empty, or a valid GSTIN (upper-cased). */
export const optionalGstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .default('')
  .superRefine((value, ctx) => {
    const result = value ? gstinSchema.safeParse(value) : null;
    if (result && !result.success) {
      ctx.addIssue({ code: 'custom', message: result.error.issues[0]!.message });
    }
  });

/** Postal address used by the account, checkout and admin. */
export const addressSchema = z.object({
  label: optionalText(30),
  fullName: requiredText('Enter the recipient’s name'),
  phone: phoneSchema,
  line1: requiredText('Enter the flat, house or street', 200),
  line2: optionalText(200),
  landmark: optionalText(100),
  city: requiredText('Enter the city or town'),
  stateCode: z.string().refine((code) => !isIndia() || getStateByGstCode(code), 'Select a state'),
  postalCode: z
    .string()
    .trim()
    .refine(
      (code) => (isIndia() ? pincodeSchema.safeParse(code).success : /^[\w -]{3,12}$/.test(code)),
      'Enter a valid PIN code',
    ),
  country: z
    .string()
    .refine((code) => config.shipping.countries.includes(code), 'We don’t ship to this country'),
  gstin: optionalGstinSchema,
});

export type AddressInput = z.output<typeof addressSchema>;
