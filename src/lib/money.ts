/** Money formatting and conversion; all amounts are integer minor units (paise). Usage: formatMoney(129950) → "₹1,299.50" */
import { config } from '@/config';

function minorDigits(currency: string): number {
  return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
    .maximumFractionDigits!;
}

type FormatMoneyOptions = {
  currency?: string;
  locale?: string;
  /** Show "₹999" instead of "₹999.00" for whole amounts (listings). */
  hideZeroDecimals?: boolean;
};

/** Format minor units using the store currency and locale. */
export function formatMoney(
  minor: number,
  {
    currency = config.localization.currency,
    locale = config.localization.locale,
    hideZeroDecimals = false,
  }: FormatMoneyOptions = {},
): string {
  const digits = minorDigits(currency);
  const factor = 10 ** digits;
  const shownDigits = hideZeroDecimals && minor % factor === 0 ? 0 : digits;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: shownDigits,
    maximumFractionDigits: shownDigits,
  }).format(minor / factor);
}

/** Convert a decimal amount (12.99) to minor units (1299). */
export function toMinor(decimal: number, currency = config.localization.currency): number {
  // toFixed removes binary noise first, so 1.005 rounds to 101 rather than 100.
  return Math.round(Number((decimal * 10 ** minorDigits(currency)).toFixed(6)));
}

/** Convert minor units back to a decimal amount (for form inputs and exports). */
export function fromMinor(minor: number, currency = config.localization.currency): number {
  return minor / 10 ** minorDigits(currency);
}

/** Whole-number discount of price against MRP, rounded down so it is never overstated. */
export function percentOff(price: number, mrp: number): number {
  if (mrp <= 0 || price >= mrp) return 0;
  return Math.floor(((mrp - price) * 100) / mrp);
}

/**
 * Share an amount by weight so the shares sum exactly; the largest remainders get the leftover
 * paise. Used for discounts and refunds.
 */
export function allocate(total: number, weights: number[]): number[] {
  const weightSum = weights.reduce((sum, w) => sum + w, 0);
  if (total <= 0 || weightSum <= 0) return weights.map(() => 0);
  const shares = weights.map((w) => Math.floor((total * w) / weightSum));
  let leftover = total - shares.reduce((sum, s) => sum + s, 0);
  const byRemainder = weights
    .map((w, index) => ({ index, remainder: (total * w) % weightSum }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { index } of byRemainder) {
    if (leftover <= 0) break;
    shares[index]! += 1;
    leftover -= 1;
  }
  return shares;
}
