/** Product CSV export and import (see csv-format.ts for the columns). */
import 'server-only';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { ConflictError } from '@/core/errors';
import { db, type Tx } from '@/db/client';
import { categories, inventoryMovements, products, productVariants } from '@/db/schema';
import { toCsv } from '@/lib/csv';
import { uniqueViolation } from '@/lib/db-helpers';
import { fromMinor } from '@/lib/money';
import { CSV_COLUMNS, parseProductCsv, type CsvRow } from './csv-format';
import { planImport, type Catalog, type ImportPlan, type NewVariant } from './import-plan';
import { announceRestock } from './restock';
import { COLOR, SIZE } from './variants';

const amount = (paise: number | null) => (paise === null ? '' : fromMinor(paise).toFixed(2));

/** Every variant of every product, one row each. */
export async function exportProductsCsv(): Promise<string> {
  const rows = await db
    .select({
      handle: products.slug,
      name: products.name,
      category: categories.slug,
      productType: products.productType,
      gender: products.gender,
      brand: products.brand,
      status: products.status,
      tags: products.tags,
      hsnCode: products.hsnCode,
      taxClass: products.taxClass,
      sku: productVariants.sku,
      optionValues: productVariants.optionValues,
      price: productVariants.price,
      mrp: productVariants.compareAtPrice,
      stock: productVariants.stock,
      weight: productVariants.weightGrams,
    })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .orderBy(asc(products.name), asc(products.id), asc(productVariants.position));
  return toCsv(
    [...CSV_COLUMNS],
    rows.map((r) => [
      r.handle,
      r.name,
      r.category,
      r.productType,
      r.gender ?? '',
      r.brand ?? '',
      r.status,
      r.tags.join(', '),
      r.hsnCode ?? '',
      r.taxClass ?? '',
      r.sku,
      r.optionValues[COLOR] ?? '',
      r.optionValues[SIZE] ?? '',
      amount(r.price),
      amount(r.mrp),
      r.stock,
      r.stock, // exported_stock
      r.weight ?? '',
    ]),
  );
}

/** The products and SKUs the rows refer to; with a transaction, they are locked. */
async function loadCatalog(rows: CsvRow[], tx: Tx | typeof db = db): Promise<Catalog> {
  const handles = [...new Set(rows.map((r) => r.handle))];
  const skus = [...new Set(rows.map((r) => r.sku))];
  if (tx !== db) {
    await tx
      .select({ id: products.id })
      .from(products)
      .where(inArray(products.slug, handles))
      .for('update');
  }
  const [found, owners, categoryRows] = await Promise.all([
    tx.query.products.findMany({
      where: inArray(products.slug, handles),
      with: { variants: true },
    }),
    tx
      .select({ sku: productVariants.sku, slug: products.slug })
      .from(productVariants)
      .innerJoin(products, eq(products.id, productVariants.productId))
      .where(inArray(productVariants.sku, skus)),
    tx.select({ id: categories.id, slug: categories.slug }).from(categories),
  ]);
  return {
    products: new Map(found.map((p) => [p.slug, p])),
    skuOwners: new Map(owners.map((o) => [o.sku, o.slug])),
    categoryIds: new Map(categoryRows.map((c) => [c.slug, c.id])),
  };
}

export type ImportPreview = Pick<ImportPlan, 'rows' | 'errors'>;

async function plan(csv: string, tx?: Tx) {
  const parsed = parseProductCsv(csv);
  const planned = planImport(parsed.rows, await loadCatalog(parsed.rows, tx));
  planned.errors = [...parsed.errors, ...planned.errors].sort((a, b) => a.line - b.line);
  return planned;
}

/** What the file would change; nothing is written. */
export async function previewImport(csv: string): Promise<ImportPreview> {
  const { rows, errors } = await plan(csv);
  return { rows, errors };
}

async function addVariants(tx: Tx, productId: string, added: NewVariant[], userId: string) {
  if (added.length === 0) return [];
  const created = await tx
    .insert(productVariants)
    .values(added.map((v) => ({ ...v, productId, isDefault: v.position === 0 })))
    .returning({ id: productVariants.id, stock: productVariants.stock });
  const stocked = created.filter((v) => v.stock > 0);
  if (stocked.length) {
    await tx.insert(inventoryMovements).values(
      stocked.map((v) => ({
        variantId: v.id,
        delta: v.stock,
        reason: 'initial' as const,
        note: 'CSV import',
        createdBy: userId,
      })),
    );
  }
  return stocked.map((v) => v.id);
}

async function apply(tx: Tx, planned: ImportPlan, userId: string) {
  const restocked: string[] = [];
  const productIds: string[] = [];
  for (const { variants, ...product } of planned.newProducts) {
    const [row] = await tx.insert(products).values(product).returning({ id: products.id });
    productIds.push(row!.id);
    await addVariants(tx, row!.id, variants, userId);
  }
  for (const update of planned.updates) {
    productIds.push(update.id);
    // Touched even for variant changes, so an edit form opened before the import can't undo it.
    await tx
      .update(products)
      .set({
        ...update.fields,
        ...(update.options && { options: update.options }),
        updatedAt: new Date(),
      })
      .where(eq(products.id, update.id));
    for (const { id, fields, stockDelta } of update.variants) {
      await tx
        .update(productVariants)
        .set({ ...fields, stock: sql`${productVariants.stock} + ${stockDelta}` })
        .where(and(eq(productVariants.id, id), eq(productVariants.productId, update.id)));
      if (stockDelta) {
        await tx.insert(inventoryMovements).values({
          variantId: id,
          delta: stockDelta,
          reason: 'adjustment',
          note: 'CSV import',
          createdBy: userId,
        });
        if (stockDelta > 0) restocked.push(id);
      }
    }
    restocked.push(...(await addVariants(tx, update.id, update.added, userId)));
  }
  return { restocked, productIds };
}

/** Apply the file in one transaction; refused if any row has a problem. */
export async function importProducts(csv: string, userId: string) {
  let result;
  try {
    result = await db.transaction(async (tx) => {
      const planned = await plan(csv, tx);
      if (planned.errors.length) {
        throw new ConflictError('The file has problems now. Preview it again.');
      }
      const applied = await apply(tx, planned, userId);
      return {
        ...applied,
        created: planned.newProducts.length,
        updated: planned.updates.length,
      };
    });
  } catch (error) {
    if (uniqueViolation(error)) {
      throw new ConflictError('A SKU or handle was taken meanwhile. Preview the file again.');
    }
    throw error;
  }
  if (result.restocked.length) await announceRestock(result.restocked);
  return result;
}
