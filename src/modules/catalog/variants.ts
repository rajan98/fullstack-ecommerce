/** Pure variant logic: generation, SKUs, titles and size availability. Used by admin and PDP. */
import { config } from '@/config';
import type { ProductOption } from '@/db/schema/catalog';
import { slugify } from '@/lib/utils';

export const COLOR = 'Color';
export const SIZE = 'Size';

export type OptionValues = Record<string, string>;

export type VariantDraft = {
  id?: string;
  optionValues: OptionValues;
  sku: string;
  price: number | null;
  compareAtPrice: number | null;
  costPrice: number | null;
  stock: number;
  weightGrams: number | null;
};

/** Order-independent identity of a variant's option values. */
export function variantKey(values: OptionValues): string {
  return Object.entries(values)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, value]) => `${name}=${value}`)
    .join('|');
}

/** Every combination of option values; a single empty one when there are no options. */
export function combinations(options: ProductOption[]): OptionValues[] {
  return options
    .filter((option) => option.values.length > 0)
    .reduce<OptionValues[]>(
      (combos, option) =>
        combos.flatMap((combo) =>
          option.values.map(({ value }) => ({ ...combo, [option.name]: value })),
        ),
      [{}],
    );
}

/** e.g. "COURT-SNEAKERS-WHITE-UK-7". */
export function buildSku(slug: string, values: OptionValues): string {
  return [slug, ...Object.values(values).map(slugify)].filter(Boolean).join('-').toUpperCase();
}

/** e.g. "Navy / M", or "Default" for a product without options. */
export function variantTitle(values: OptionValues, options: ProductOption[]): string {
  return (
    options
      .map((option) => values[option.name])
      .filter(Boolean)
      .join(' / ') || 'Default'
  );
}

/**
 * The variants for `options`. Existing variants with the same values are kept (later entries in
 * `existing` win); new ones copy prices from a variant of the same color.
 */
export function generateVariants(
  options: ProductOption[],
  existing: VariantDraft[],
  slug: string,
): VariantDraft[] {
  const byKey = new Map(existing.map((v) => [variantKey(v.optionValues), v]));
  const newestFirst = [...existing].reverse();
  return combinations(options).map((values) => {
    const match = byKey.get(variantKey(values));
    if (match) return match;
    const sibling =
      newestFirst.find((v) => values[COLOR] && v.optionValues[COLOR] === values[COLOR]) ??
      newestFirst[0];
    return {
      optionValues: values,
      sku: buildSku(slug, values),
      price: sibling?.price ?? null,
      compareAtPrice: sibling?.compareAtPrice ?? null,
      costPrice: sibling?.costPrice ?? null,
      stock: 0,
      weightGrams: sibling?.weightGrams ?? null,
    };
  });
}

/** The variant matching a complete selection, e.g. { Color: 'Navy', Size: 'M' }. */
export function resolveVariant<T extends { optionValues: OptionValues }>(
  variants: T[],
  selection: OptionValues,
): T | undefined {
  const key = variantKey(selection);
  return variants.find((v) => variantKey(v.optionValues) === key);
}

/** Sizes offered in a color (all colors when omitted), with their stock. */
export function availableSizesForColor<T extends { optionValues: OptionValues; stock: number }>(
  variants: T[],
  color?: string,
): { size: string; stock: number; variant: T }[] {
  return variants
    .filter((v) => v.optionValues[SIZE] && (!color || v.optionValues[COLOR] === color))
    .map((v) => ({ size: v.optionValues[SIZE]!, stock: v.stock, variant: v }));
}

/** Can it be bought now? Follows the store's stock settings. */
export function isAvailable(stock: number, inventory = config.commerce.inventory): boolean {
  return !inventory.trackStock || inventory.allowBackorder || stock > 0;
}
