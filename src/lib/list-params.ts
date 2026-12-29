/**
 * URL list state (search, page, sort). Bad values fall back to defaults instead of failing.
 * Usage: const params = parseListParams(await searchParams, { sorts: ['name', 'createdAt'] })
 */
import { z } from 'zod';

export type SearchParams = Record<string, string | string[] | undefined>;

export type ListParams<S extends string = string> = {
  q: string;
  page: number;
  pageSize: number;
  sort: S;
  dir: 'asc' | 'desc';
};

type Options<S extends string> = {
  sorts: readonly [S, ...S[]];
  defaultDir?: 'asc' | 'desc';
  pageSize?: number;
};

/** First value of a (possibly repeated) query parameter. */
export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** The value if it's one of the allowed ones, else undefined. */
export const oneOf = <T extends string>(value: string | undefined, allowed: readonly T[]) =>
  allowed.find((item) => item === value);

/** A real "YYYY-MM-DD" date from the URL, else undefined. */
export function dayParam(value: string | string[] | undefined): string | undefined {
  const day = firstParam(value);
  return day && z.iso.date().safeParse(day).success ? day : undefined;
}

/** Parse q, page, pageSize, sort and dir; the first entry of `sorts` is the default. */
export function parseListParams<const S extends string>(
  searchParams: SearchParams,
  { sorts, defaultDir = 'desc', pageSize = 20 }: Options<S>,
): ListParams<S> {
  const schema = z.object({
    q: z.string().trim().max(100).catch(''),
    page: z.coerce.number().int().min(1).max(10_000).catch(1),
    pageSize: z.coerce.number().int().min(1).max(100).catch(pageSize),
    sort: z.enum(sorts).catch(sorts[0]),
    dir: z.enum(['asc', 'desc']).catch(defaultDir),
  });
  const values = Object.fromEntries(
    Object.entries(searchParams).map(([key, value]) => [key, firstParam(value)]),
  );
  return schema.parse(values) as ListParams<S>;
}
