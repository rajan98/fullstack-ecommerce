/**
 * Storefront listing filters as URL query parameters (shareable, back button works).
 * Usage: const filters = parseProductFilters(await searchParams)
 */
import { z } from 'zod';
import { config } from '@/config';
import { toMinor } from '@/lib/money';
import type { SearchParams } from '@/lib/list-params';

export const PRODUCT_SORTS = [
  'newest',
  'price_asc',
  'price_desc',
  'discount',
  'popular',
  'relevance',
] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export const DISCOUNT_BUCKETS = [10, 20, 30, 40, 50];
export const PRODUCTS_PER_PAGE = 24;

export type ProductFilters = {
  q: string;
  genders: string[];
  productType?: string;
  sizes: string[];
  colors: string[];
  brands: string[];
  /** Paise. */
  minPrice?: number;
  maxPrice?: number;
  minDiscount?: number;
  inStock: boolean;
  sort: ProductSort;
  page: number;
};

const list = z
  .union([z.string(), z.array(z.string())])
  .transform((value) => [...new Set([value].flat().filter(Boolean))].slice(0, 20))
  .catch([]);
const rupees = z.coerce
  .number()
  .min(0)
  .max(10_000_000)
  .transform((n) => toMinor(n));
const optionalRupees = z.union([z.literal('').transform(() => undefined), rupees]).catch(undefined);

/** Parse and sanitize; anything invalid is ignored rather than failing the page. */
export function parseProductFilters(params: SearchParams): ProductFilters {
  const first = (value: string | string[] | undefined) => [value].flat()[0];
  const q = (first(params.q) ?? '').trim().slice(0, 100);
  const genders = list.parse(params.gender ?? []);
  const productType = first(params.type);
  const defaultSort: ProductSort = q ? 'relevance' : 'newest';

  return {
    q,
    genders: genders.filter((g) => (config.catalog.genders as string[]).includes(g)),
    productType:
      productType && productType in config.catalog.productTypes ? productType : undefined,
    sizes: list.parse(params.size ?? []),
    colors: list.parse(params.color ?? []),
    brands: list.parse(params.brand ?? []),
    minPrice: optionalRupees.parse(first(params.min) ?? ''),
    maxPrice: optionalRupees.parse(first(params.max) ?? ''),
    minDiscount: z.coerce
      .number()
      .int()
      .min(1)
      .max(99)
      .optional()
      .catch(undefined)
      .parse(first(params.discount) || undefined),
    inStock: first(params.stock) === '1',
    sort: z.enum(PRODUCT_SORTS).catch(defaultSort).parse(first(params.sort)),
    page: z.coerce.number().int().min(1).max(1000).catch(1).parse(first(params.page)),
  };
}

/** True when anything narrows or re-orders the default listing (used for SEO). */
export function isFiltered(filters: ProductFilters): boolean {
  return (
    filters.genders.length > 0 ||
    filters.sizes.length > 0 ||
    filters.colors.length > 0 ||
    filters.brands.length > 0 ||
    filters.productType !== undefined ||
    filters.minPrice !== undefined ||
    filters.maxPrice !== undefined ||
    filters.minDiscount !== undefined ||
    filters.inStock ||
    filters.sort !== 'newest' ||
    filters.page > 1
  );
}
