/** Query helpers shared by services. */
import 'server-only';
import { and, eq, gte, sql, type SQL } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { notFound } from 'next/navigation';
import { config } from '@/config';
import { NotFoundError } from '@/core/errors';
import type { Paginated } from '@/core/types';
import type { Tx } from '@/db/client';
import { documentSequences, productVariants } from '@/db/schema';
import { financialYear } from './datetime';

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

/**
 * Next invoice or credit note number for the financial year of `date`, e.g. "SN/26-27/000001".
 * The counter row stays locked until the transaction ends, so numbers are unique and gap-free.
 */
export async function nextDocumentNumber(
  tx: Tx,
  kind: 'invoice' | 'credit_note',
  date: Date = new Date(),
): Promise<string> {
  const year = financialYear(date);
  const [row] = await tx
    .insert(documentSequences)
    .values({ kind, financialYear: year, lastNumber: 1 })
    .onConflictDoUpdate({
      target: [documentSequences.kind, documentSequences.financialYear],
      set: { lastNumber: sql`${documentSequences.lastNumber} + 1` },
    })
    .returning({ number: documentSequences.lastNumber });
  const prefix = `${config.commerce.invoicePrefix}${kind === 'credit_note' ? 'C' : ''}`;
  return `${prefix}/${year}/${String(row!.number).padStart(6, '0')}`;
}

/**
 * Take stock for a sale in one statement; false when not enough is left.
 * With stock tracking off nothing changes; with backorders on stock may go negative.
 */
export async function decrementIfAvailable(
  tx: Tx,
  variantId: string,
  quantity: number,
): Promise<boolean> {
  const { trackStock, allowBackorder } = config.commerce.inventory;
  if (!trackStock) return true;
  const rows = await tx
    .update(productVariants)
    .set({ stock: sql`${productVariants.stock} - ${quantity}` })
    .where(
      and(
        eq(productVariants.id, variantId),
        allowBackorder ? undefined : gte(productVariants.stock, quantity),
      ),
    )
    .returning({ id: productVariants.id });
  return rows.length > 0;
}
