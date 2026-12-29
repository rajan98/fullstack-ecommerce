/** Zod validators for Indian PIN codes, mobile numbers and GSTINs. Usage: indianMobileSchema.parse('098765 43210') → "+919876543210" */
import { z } from 'zod';
import { getStateByGstCode } from './states';

const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const GSTIN_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** 6-digit Indian PIN code (cannot start with 0). */
export const pincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit PIN code');

/** Normalise "98765 43210", "+91…", "91…" or "0…" to "+919876543210"; null if invalid. */
export function normalizeMobile(input: string): string | null {
  const compact = input.replace(/[\s\-()]/g, '');
  const national = compact.replace(/^(\+91|91(?=\d{10}$)|0(?=\d{10}$))/, '');
  return /^[6-9]\d{9}$/.test(national) ? `+91${national}` : null;
}

/** Indian mobile number, output normalised to E.164 (+91XXXXXXXXXX). */
export const indianMobileSchema = z.string().transform((value, ctx) => {
  const mobile = normalizeMobile(value);
  if (!mobile) {
    ctx.addIssue({ code: 'custom', message: 'Enter a valid 10-digit mobile number' });
    return z.NEVER;
  }
  return mobile;
});

function gstinCheckCharacter(first14: string): string {
  let sum = 0;
  for (let i = 0; i < first14.length; i++) {
    const product = GSTIN_CHARS.indexOf(first14.charAt(i)) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return GSTIN_CHARS.charAt((36 - (sum % 36)) % 36);
}

/** 15-character GSTIN with a valid state code and check character. */
export const gstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(GSTIN_PATTERN, { error: 'Enter a valid 15-character GSTIN', abort: true })
  .refine((v) => getStateByGstCode(v.slice(0, 2)), {
    error: 'GSTIN has an unknown state code',
    abort: true,
  })
  .refine((v) => gstinCheckCharacter(v.slice(0, 14)) === v.charAt(14), 'GSTIN checksum is invalid');
