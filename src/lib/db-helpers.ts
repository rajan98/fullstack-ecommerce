/** Query helpers shared by services. */
import 'server-only';
import { sql, type SQL } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { notFound } from 'next/navigation';
import { NotFoundError } from '@/core/errors';
import type { Paginated } from '@/core/types';

/** Run a page query and its count together. */
export async function paginate<T>(
  { page, pageSize }: { page: number; pageSize: number },
  query: (limit: number, offset: number) => PromiseLike<T[]>,
  count: () => PromiseLike<number>,
): Promise<Paginated<T>> {
  const [items, total] = await Promise.all([query(pageSize, (page - 1) * pageSize), count()]);
  return { items, total, page, pageSize };
}

/** Case-insensitive "contains" for user input (%, _ and \ are matched literally). */
export function contains(column: AnyPgColumn | SQL, text: string): SQL {
  const pattern = `%${text.replace(/[\\%_]/g, '\\$&')}%`;
  return sql`${column} ilike ${pattern}`;
}

/** `.catch(orNotFound)` on a page lookup: missing records 404, other errors still surface. */
export function orNotFound(error: unknown): never {
  if (error instanceof NotFoundError) notFound();
  throw error;
}

/** The violated constraint name when a query failed on a unique index, else null. */
export function uniqueViolation(error: unknown): string | null {
  // Drizzle wraps the driver error in `cause`.
  const cause = (error as { cause?: unknown })?.cause ?? error;
  const { code, constraint_name } = cause as { code?: string; constraint_name?: string };
  return code === '23505' ? (constraint_name ?? '') : null;
}
