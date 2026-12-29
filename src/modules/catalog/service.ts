/** Catalog reads and writes for the admin panel. */
import 'server-only';
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNotNull,
  lte,
  max,
  min,
  ne,
  or,
  sql,
  sum,
} from 'drizzle-orm';
import { getStorage } from '@/adapters/storage';
import { config } from '@/config';
import { ConflictError, NotFoundError, OutOfStockError, ValidationError } from '@/core/errors';
import { db, type Tx } from '@/db/client';
import {
  categories,
  inventoryMovements,
  productImages,
  products,
  productVariants,
  sizeCharts,
  user,
} from '@/db/schema';
import { contains, paginate, uniqueViolation } from '@/lib/db-helpers';
import type { ListParams } from '@/lib/list-params';
import { logger } from '@/lib/logger';
import { slugify } from '@/lib/utils';
import { createsCycle, flattenTree } from './category-tree';
import type { CategoryInput, ProductInput, SizeChartInput, StockAdjustment } from './schemas';
import { variantTitle } from './variants';

const orNull = (value: string) => value || null;
const lowStock = () => config.commerce.inventory.lowStockThreshold;

/** Public URL of a stored catalog image. */
export const imageUrl = (key: string) => getStorage().getPublicUrl(key);

/** Delete stored files that no record references any more (after a change commits). */
async function deleteUnusedImages(keys: (string | null)[]) {
  const candidates = [...new Set(keys.filter((key): key is string => Boolean(key)))];
  if (candidates.length === 0) return;
  const used = await Promise.all([
    db
      .select({ key: productImages.storageKey })
      .from(productImages)
      .where(inArray(productImages.storageKey, candidates)),
    db
      .select({ key: categories.imageKey })
      .from(categories)
      .where(inArray(categories.imageKey, candidates)),
    db
      .select({ key: sizeCharts.imageKey })
      .from(sizeCharts)
      .where(inArray(sizeCharts.imageKey, candidates)),
  ]);
  const stillUsed = new Set(used.flat().map((row) => row.key));
  for (const key of candidates.filter((k) => !stillUsed.has(k))) {
    try {
      await getStorage().delete(key, 'public');
    } catch (error) {
      logger.warn('Could not delete unused image', { key, error });
    }
  }
}

/** Turn a duplicate-key error into a message on the right form field. */
function duplicateError(error: unknown): never {
  const constraint = uniqueViolation(error);
  if (constraint?.includes('slug')) {
    throw new ValidationError('That slug is already used', { slug: ['Already used'] });
  }
  if (constraint?.includes('sku'))
    throw new ValidationError('A SKU is already used by another product');
  throw error;
}

// ── Categories ───────────────────────────────────────────────────────

/** All categories in tree order with product counts. */
export async function getCategoryTree() {
  const rows = await db
    .select({
      id: categories.id,
      parentId: categories.parentId,
      name: categories.name,
      slug: categories.slug,
      position: categories.position,
      isActive: categories.isActive,
      productType: categories.productType,
      sizeChartId: categories.sizeChartId,
      productCount: count(products.id),
    })
    .from(categories)
    .leftJoin(products, eq(products.categoryId, categories.id))
    .groupBy(categories.id);
  return flattenTree(rows);
}

export type CategoryNode = Awaited<ReturnType<typeof getCategoryTree>>[number];

export async function getCategory(id: string) {
  const [row] = await db.select().from(categories).where(eq(categories.id, id));
  if (!row) throw new NotFoundError('Category not found');
  return row;
}

function categoryRow(input: CategoryInput) {
  return {
    name: input.name,
    slug: input.slug,
    parentId: orNull(input.parentId),
    description: orNull(input.description),
    productType: orNull(input.productType),
    sizeChartId: orNull(input.sizeChartId),
    imageKey: orNull(input.imageKey),
    isActive: input.isActive,
    seoTitle: orNull(input.seoTitle),
    seoDescription: orNull(input.seoDescription),
  };
}

export async function createCategory(input: CategoryInput): Promise<string> {
  const row = categoryRow(input);
  const [last] = await db
    .select({ position: max(categories.position) })
    .from(categories)
    .where(
      row.parentId ? eq(categories.parentId, row.parentId) : sql`${categories.parentId} is null`,
    );
  try {
    const [created] = await db
      .insert(categories)
      .values({ ...row, position: (last?.position ?? -1) + 1 })
      .returning({ id: categories.id });
    return created!.id;
  } catch (error) {
    duplicateError(error);
  }
}

export async function updateCategory(id: string, input: CategoryInput): Promise<void> {
  const current = await getCategory(id);
  const all = await db
    .select({ id: categories.id, parentId: categories.parentId })
    .from(categories);
  const row = categoryRow(input);
  if (createsCycle(all, id, row.parentId)) {
    throw new ValidationError('A category cannot be inside itself', {
      parentId: ['Choose a different parent'],
    });
  }
  try {
    await db.update(categories).set(row).where(eq(categories.id, id));
  } catch (error) {
    duplicateError(error);
  }
  if (current.imageKey !== row.imageKey) await deleteUnusedImages([current.imageKey]);
}

/** Only empty categories (no products, no subcategories) can be deleted. */
export async function deleteCategory(id: string): Promise<void> {
  const current = await getCategory(id);
  const [[child], [product]] = await Promise.all([
    db.select({ id: categories.id }).from(categories).where(eq(categories.parentId, id)).limit(1),
    db.select({ id: products.id }).from(products).where(eq(products.categoryId, id)).limit(1),
  ]);
  if (child) throw new ConflictError('Move or delete its subcategories first');
  if (product) throw new ConflictError('Move its products to another category first');
  await db.delete(categories).where(eq(categories.id, id));
  await deleteUnusedImages([current.imageKey]);
}

/** Set sibling order to the order of `ids`. */
export async function reorderCategories(ids: string[]): Promise<void> {
  const rows = await db
    .select({ parentId: categories.parentId })
    .from(categories)
    .where(inArray(categories.id, ids));
  if (rows.length !== ids.length || new Set(rows.map((r) => r.parentId)).size !== 1) {
    throw new ConflictError('Categories changed; reload the page');
  }
  await db.transaction(async (tx) => {
    for (const [position, id] of ids.entries()) {
      await tx.update(categories).set({ position }).where(eq(categories.id, id));
    }
  });
}

// ── Size charts ──────────────────────────────────────────────────────

export async function listSizeCharts(params: ListParams<'name' | 'createdAt'>) {
  const where = params.q ? contains(sizeCharts.name, params.q) : undefined;
  const order = params.dir === 'asc' ? asc : desc;
  return paginate(
    params,
    (limit, offset) =>
      db
        .select({
          id: sizeCharts.id,
          name: sizeCharts.name,
          productType: sizeCharts.productType,
          unit: sizeCharts.unit,
          sizes: sql<number>`jsonb_array_length(${sizeCharts.rows})`,
          createdAt: sizeCharts.createdAt,
        })
        .from(sizeCharts)
        .where(where)
        .orderBy(order(params.sort === 'name' ? sizeCharts.name : sizeCharts.createdAt))
        .limit(limit)
        .offset(offset),
    () => db.$count(sizeCharts, where),
  );
}

export const listSizeChartOptions = () =>
  db
    .select({ id: sizeCharts.id, name: sizeCharts.name, productType: sizeCharts.productType })
    .from(sizeCharts)
    .orderBy(asc(sizeCharts.name));

export async function getSizeChart(id: string) {
  const [row] = await db.select().from(sizeCharts).where(eq(sizeCharts.id, id));
  if (!row) throw new NotFoundError('Size chart not found');
  return row;
}

const sizeChartRow = (input: SizeChartInput) => ({
  ...input,
  imageKey: orNull(input.imageKey),
  notes: orNull(input.notes),
});

export async function createSizeChart(input: SizeChartInput): Promise<string> {
  const [row] = await db
    .insert(sizeCharts)
    .values(sizeChartRow(input))
    .returning({ id: sizeCharts.id });
  return row!.id;
}

export async function updateSizeChart(id: string, input: SizeChartInput): Promise<void> {
  const current = await getSizeChart(id);
  await db.update(sizeCharts).set(sizeChartRow(input)).where(eq(sizeCharts.id, id));
  if (current.imageKey !== orNull(input.imageKey)) await deleteUnusedImages([current.imageKey]);
}

export async function deleteSizeChart(id: string): Promise<void> {
  const current = await getSizeChart(id);
  const [usedByCategories, usedByProducts] = await Promise.all([
    db.$count(categories, eq(categories.sizeChartId, id)),
    db.$count(products, eq(products.sizeChartId, id)),
  ]);
  if (usedByCategories + usedByProducts > 0) {
    throw new ConflictError(
      `Used by ${usedByProducts} products and ${usedByCategories} categories; change them first`,
    );
  }
  await db.delete(sizeCharts).where(eq(sizeCharts.id, id));
  await deleteUnusedImages([current.imageKey]);
}

// ── Products ─────────────────────────────────────────────────────────

export type ProductFilters = {
  status?: 'draft' | 'active' | 'archived';
  categoryId?: string;
  productType?: string;
  gender?: 'men' | 'women' | 'kids' | 'unisex';
};

export async function listProducts(
  params: ListParams<'createdAt' | 'name' | 'price' | 'stock'>,
  filters: ProductFilters = {},
) {
  const stats = db
    .select({
      productId: productVariants.productId,
      minPrice: min(productVariants.price).as('min_price'),
      maxPrice: max(productVariants.price).as('max_price'),
      stock: sum(productVariants.stock).mapWith(Number).as('total_stock'),
      variants: count().as('variant_count'),
    })
    .from(productVariants)
    .groupBy(productVariants.productId)
    .as('stats');

  const q = params.q;
  const where = and(
    q
      ? or(
          contains(products.name, q),
          contains(products.slug, q),
          sql`exists (select 1 from ${productVariants} where ${productVariants.productId} = ${products.id} and ${contains(productVariants.sku, q)})`,
        )
      : undefined,
    filters.status ? eq(products.status, filters.status) : undefined,
    filters.categoryId ? eq(products.categoryId, filters.categoryId) : undefined,
    filters.productType ? eq(products.productType, filters.productType) : undefined,
    filters.gender ? eq(products.gender, filters.gender) : undefined,
  );
  const sortColumn = {
    createdAt: products.createdAt,
    name: products.name,
    price: stats.minPrice,
    stock: stats.stock,
  }[params.sort];
  const order = params.dir === 'asc' ? asc : desc;

  return paginate(
    params,
    (limit, offset) =>
      db
        .select({
          id: products.id,
          name: products.name,
          slug: products.slug,
          status: products.status,
          productType: products.productType,
          category: categories.name,
          minPrice: stats.minPrice,
          maxPrice: stats.maxPrice,
          stock: stats.stock,
          variants: stats.variants,
          imageKey: sql<
            string | null
          >`(select ${productImages.storageKey} from ${productImages} where ${productImages.productId} = ${products.id} order by ${productImages.position} limit 1)`,
        })
        .from(products)
        .innerJoin(categories, eq(categories.id, products.categoryId))
        .leftJoin(stats, eq(stats.productId, products.id))
        .where(where)
        .orderBy(order(sortColumn), asc(products.id))
        .limit(limit)
        .offset(offset),
    () => db.$count(products, where),
  );
}

export type ProductListItem = Awaited<ReturnType<typeof listProducts>>['items'][number];

export async function getProductForAdmin(id: string) {
  const product = await db.query.products.findFirst({
    where: eq(products.id, id),
    with: {
      variants: { orderBy: asc(productVariants.position) },
      images: { orderBy: asc(productImages.position) },
    },
  });
  if (!product) throw new NotFoundError('Product not found');
  return product;
}

export type AdminProduct = Awaited<ReturnType<typeof getProductForAdmin>>;

/** Values already used for each attribute, per product type (form suggestions). */
export async function getAttributeSuggestions() {
  const rows = await db.execute<{ type: string; key: string; value: string }>(sql`
    select distinct ${products.productType} as type, a.key, a.value
    from ${products}, jsonb_each_text(${products.attributes}) as a
    limit 1000`);
  const result: Record<string, Record<string, string[]>> = {};
  for (const { type, key, value } of rows) {
    ((result[type] ??= {})[key] ??= []).push(value);
  }
  return result;
}

/** Variants that appear in orders (movements with an order reference). */
async function soldVariantIds(variantIds: string[]): Promise<Set<string>> {
  if (variantIds.length === 0) return new Set();
  const rows = await db
    .selectDistinct({ id: inventoryMovements.variantId })
    .from(inventoryMovements)
    .where(
      and(
        inArray(inventoryMovements.variantId, variantIds),
        inArray(inventoryMovements.reason, ['sale', 'cancel', 'return']),
        isNotNull(inventoryMovements.reference),
      ),
    );
  return new Set(rows.map((row) => row.id));
}

function productRow(input: ProductInput) {
  return {
    name: input.name,
    slug: input.slug,
    productType: input.productType,
    gender: input.gender || null,
    categoryId: input.categoryId,
    brand: orNull(input.brand),
    shortDescription: orNull(input.shortDescription),
    description: orNull(input.description),
    tags: input.tags,
    attributes: Object.fromEntries(Object.entries(input.attributes).filter(([, v]) => v)),
    options: input.options.filter((o) => o.values.length > 0),
    taxClass: orNull(input.taxClass),
    hsnCode: orNull(input.hsnCode),
    sizeChartId: orNull(input.sizeChartId),
    countryOfOrigin: orNull(input.countryOfOrigin),
    seoTitle: orNull(input.seoTitle),
    seoDescription: orNull(input.seoDescription),
    status: input.status,
    isFeatured: input.isFeatured,
  };
}

function variantRow(input: ProductInput, index: number) {
  const { optionValues, sku, price, compareAtPrice, costPrice, weightGrams } =
    input.variants[index]!;
  return {
    optionValues,
    sku,
    price,
    compareAtPrice,
    costPrice,
    weightGrams,
    title: variantTitle(optionValues, input.options),
    position: index,
    isDefault: index === 0,
  };
}

/** Report SKUs used by other products on the matching rows. */
async function assertSkusFree(input: ProductInput, productId?: string) {
  const skus = input.variants.map((v) => v.sku);
  const taken = await db
    .select({ sku: productVariants.sku })
    .from(productVariants)
    .where(
      and(
        inArray(productVariants.sku, skus),
        productId ? ne(productVariants.productId, productId) : undefined,
      ),
    );
  if (taken.length === 0) return;
  const used = new Set(taken.map((t) => t.sku));
  throw new ValidationError(
    `SKU already used by another product: ${[...used].join(', ')}`,
    Object.fromEntries(
      skus.flatMap((sku, i) => (used.has(sku) ? [[`variants.${i}.sku`, ['Already used']]] : [])),
    ),
  );
}

async function insertImages(tx: Tx, productId: string, images: ProductInput['images']) {
  if (images.length === 0) return;
  await tx.insert(productImages).values(
    images.map((image, position) => ({
      productId,
      storageKey: image.key,
      color: orNull(image.color),
      alt: image.alt,
      position,
    })),
  );
}

/** Insert variants and record their opening stock. */
async function insertVariants(
  tx: Tx,
  productId: string,
  rows: (ReturnType<typeof variantRow> & { stock: number })[],
  userId: string,
) {
  if (rows.length === 0) return;
  const created = await tx
    .insert(productVariants)
    .values(rows.map((row) => ({ ...row, productId })))
    .returning({ id: productVariants.id, stock: productVariants.stock });
  const stocked = created.filter((v) => v.stock > 0);
  if (stocked.length > 0) {
    await tx.insert(inventoryMovements).values(
      stocked.map((v) => ({
        variantId: v.id,
        delta: v.stock,
        reason: 'initial' as const,
        createdBy: userId,
      })),
    );
  }
}

export async function createProduct(input: ProductInput, userId: string): Promise<string> {
  await assertSkusFree(input);
  try {
    return await db.transaction(async (tx) => {
      const [product] = await tx
        .insert(products)
        .values(productRow(input))
        .returning({ id: products.id });
      const rows = input.variants.map((v, i) => ({ ...variantRow(input, i), stock: v.stock }));
      await insertVariants(tx, product!.id, rows, userId);
      await insertImages(tx, product!.id, input.images);
      return product!.id;
    });
  } catch (error) {
    duplicateError(error);
  }
}

/**
 * Update a product. Stock of existing variants is left alone (orders change it; use inventory
 * adjustments). Variants that were ordered cannot be removed. `version` is the `updatedAt` the
 * editor loaded, so a stale form can't overwrite or delete newer changes.
 */
export async function updateProduct(
  id: string,
  version: number,
  input: ProductInput,
  userId: string,
) {
  const stale = () =>
    new ConflictError('This product changed since you opened it. Reload and try again.');
  const current = await getProductForAdmin(id);
  const currentIds = new Set(current.variants.map((v) => v.id));
  const keptIds = new Set(input.variants.flatMap((v) => (v.id ? [v.id] : [])));
  if ([...keptIds].some((variantId) => !currentIds.has(variantId))) throw stale();
  const removed = current.variants.filter((v) => !keptIds.has(v.id));
  const sold = await soldVariantIds(removed.map((v) => v.id));
  if (sold.size > 0) {
    const titles = removed.filter((v) => sold.has(v.id)).map((v) => v.title);
    throw new ConflictError(
      `Ordered variants can't be removed (${titles.join(', ')}). Set their stock to 0.`,
    );
  }
  await assertSkusFree(input, id);

  try {
    await db.transaction(async (tx) => {
      // Lock the row so two saves can't both pass the version check.
      const [row] = await tx
        .select({ updatedAt: products.updatedAt })
        .from(products)
        .where(eq(products.id, id))
        .for('update');
      if (row?.updatedAt.getTime() !== version) throw stale();

      await tx.update(products).set(productRow(input)).where(eq(products.id, id));
      if (removed.length > 0) {
        await tx.delete(productVariants).where(
          inArray(
            productVariants.id,
            removed.map((v) => v.id),
          ),
        );
      }
      // Park changed SKUs first so two variants can swap them without a unique clash.
      const renamed = input.variants.filter(
        (v) => v.id && current.variants.find((c) => c.id === v.id)!.sku !== v.sku,
      );
      for (const variant of renamed) {
        await tx
          .update(productVariants)
          .set({ sku: `TMP-${variant.id}` })
          .where(eq(productVariants.id, variant.id!));
      }
      const added: (ReturnType<typeof variantRow> & { stock: number })[] = [];
      for (const [index, variant] of input.variants.entries()) {
        const row = variantRow(input, index);
        if (!variant.id) added.push({ ...row, stock: variant.stock });
        else await tx.update(productVariants).set(row).where(eq(productVariants.id, variant.id));
      }
      await insertVariants(tx, id, added, userId);
      await tx.delete(productImages).where(eq(productImages.productId, id));
      await insertImages(tx, id, input.images);
    });
  } catch (error) {
    duplicateError(error);
  }
  await deleteUnusedImages(current.images.map((image) => image.storageKey));
}

export async function archiveProducts(ids: string[]): Promise<void> {
  await db.update(products).set({ status: 'archived' }).where(inArray(products.id, ids));
}

/** Delete a product that was never ordered; otherwise it must be archived. */
export async function deleteProduct(id: string): Promise<void> {
  const product = await getProductForAdmin(id);
  if ((await soldVariantIds(product.variants.map((v) => v.id))).size > 0) {
    throw new ConflictError('This product has been ordered. Archive it instead.');
  }
  await db.delete(products).where(eq(products.id, id));
  await deleteUnusedImages(product.images.map((image) => image.storageKey));
}

/** First of "value", "value-2", "value-3"… that `taken` doesn't contain. */
function firstFree(value: string, taken: Set<string>): string {
  let candidate = value;
  for (let n = 2; taken.has(candidate); n++) candidate = `${value}-${n}`;
  return candidate;
}

/** A row without its identity columns, ready to insert as a copy. */
function withoutKeys<T extends object, K extends keyof T>(row: T, keys: K[]): Omit<T, K> {
  const copy = { ...row };
  for (const key of keys) delete copy[key];
  return copy;
}

/** Draft copy with no stock; images are shared (files are only deleted when unused). */
export async function duplicateProduct(id: string): Promise<string> {
  const source = await getProductForAdmin(id);
  const baseSlug = `${source.slug}-copy`.slice(0, 75);
  const [slugs, skus] = await Promise.all([
    db.select({ slug: products.slug }).from(products).where(contains(products.slug, baseSlug)),
    db
      .select({ sku: productVariants.sku })
      .from(productVariants)
      .where(contains(productVariants.sku, '-COPY')),
  ]);
  const slug = firstFree(baseSlug, new Set(slugs.map((s) => s.slug)));
  const takenSkus = new Set(skus.map((s) => s.sku));
  const { variants, images, ...product } = source;
  const fields = withoutKeys(product, ['id', 'searchVector', 'createdAt', 'updatedAt']);

  return db.transaction(async (tx) => {
    const [copy] = await tx
      .insert(products)
      .values({
        ...fields,
        name: `${source.name} (copy)`,
        slug: slugify(slug),
        status: 'draft',
        isFeatured: false,
        ratingAvg: 0,
        ratingCount: 0,
      })
      .returning({ id: products.id });
    await tx.insert(productVariants).values(
      variants.map((variant) => {
        const sku = firstFree(`${variant.sku}-COPY`, takenSkus);
        takenSkus.add(sku);
        const row = withoutKeys(variant, ['id', 'createdAt', 'updatedAt']);
        return { ...row, productId: copy!.id, sku, stock: 0 };
      }),
    );
    if (images.length > 0) {
      await tx.insert(productImages).values(
        images.map((image) => ({
          ...withoutKeys(image, ['id', 'createdAt']),
          productId: copy!.id,
        })),
      );
    }
    return copy!.id;
  });
}

// ── Inventory ────────────────────────────────────────────────────────

export type StockFilter = 'low' | 'out' | undefined;

const stockCondition = (filter: StockFilter) =>
  filter === 'out'
    ? lte(productVariants.stock, 0)
    : filter === 'low'
      ? lte(productVariants.stock, lowStock())
      : undefined;

export async function listInventory(
  params: ListParams<'product' | 'sku' | 'stock'>,
  filter: StockFilter,
) {
  const where = and(
    params.q
      ? or(contains(products.name, params.q), contains(productVariants.sku, params.q))
      : undefined,
    stockCondition(filter),
    ne(products.status, 'archived'),
  );
  const sortColumn = {
    product: products.name,
    sku: productVariants.sku,
    stock: productVariants.stock,
  }[params.sort];
  const order = params.dir === 'asc' ? asc : desc;
  const base = () =>
    db
      .select({ n: count() })
      .from(productVariants)
      .innerJoin(products, eq(products.id, productVariants.productId));

  return paginate(
    params,
    (limit, offset) =>
      db
        .select({
          variantId: productVariants.id,
          productId: products.id,
          productName: products.name,
          title: productVariants.title,
          sku: productVariants.sku,
          stock: productVariants.stock,
        })
        .from(productVariants)
        .innerJoin(products, eq(products.id, productVariants.productId))
        .where(where)
        .orderBy(order(sortColumn), asc(productVariants.position), asc(productVariants.id))
        .limit(limit)
        .offset(offset),
    async () => (await base().where(where))[0]!.n,
  );
}

export type InventoryRow = Awaited<ReturnType<typeof listInventory>>['items'][number];

/** Change stock and record why; refuses to go negative unless backorders are allowed. */
export async function adjustStock(input: StockAdjustment, userId: string): Promise<number> {
  const { variantId, delta, reason, note } = input;
  return db.transaction(async (tx) => {
    const enough = config.commerce.inventory.allowBackorder
      ? undefined
      : sql`${productVariants.stock} + ${delta} >= 0`;
    const [updated] = await tx
      .update(productVariants)
      .set({ stock: sql`${productVariants.stock} + ${delta}` })
      .where(and(eq(productVariants.id, variantId), enough))
      .returning({ stock: productVariants.stock });
    if (!updated) {
      const [exists] = await tx
        .select({ id: productVariants.id })
        .from(productVariants)
        .where(eq(productVariants.id, variantId));
      if (!exists) throw new NotFoundError('Variant not found');
      throw new OutOfStockError('Stock cannot go below zero');
    }
    await tx
      .insert(inventoryMovements)
      .values({ variantId, delta, reason, note: orNull(note), createdBy: userId });
    return updated.stock;
  });
}

/** Latest stock changes of one variant, with who made them. */
export async function getStockHistory(variantId: string) {
  const [variant] = await db
    .select({
      title: productVariants.title,
      sku: productVariants.sku,
      stock: productVariants.stock,
      product: products.name,
    })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(eq(productVariants.id, variantId));
  if (!variant) return null;
  const movements = await db
    .select({
      id: inventoryMovements.id,
      delta: inventoryMovements.delta,
      reason: inventoryMovements.reason,
      note: inventoryMovements.note,
      createdAt: inventoryMovements.createdAt,
      by: user.name,
    })
    .from(inventoryMovements)
    .leftJoin(user, eq(user.id, inventoryMovements.createdBy))
    .where(eq(inventoryMovements.variantId, variantId))
    .orderBy(desc(inventoryMovements.createdAt))
    .limit(50);
  return { variant, movements };
}

/** Dashboard numbers. */
export async function getCatalogStats() {
  const stockCount = async (filter: StockFilter) => {
    const [row] = await db
      .select({ n: count() })
      .from(productVariants)
      .innerJoin(products, eq(products.id, productVariants.productId))
      .where(and(eq(products.status, 'active'), stockCondition(filter)));
    return row!.n;
  };
  const [total, low, out] = await Promise.all([
    db.$count(products, ne(products.status, 'archived')),
    stockCount('low'),
    stockCount('out'),
  ]);
  return { products: total, lowStock: low, outOfStock: out };
}
