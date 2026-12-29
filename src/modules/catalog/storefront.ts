/**
 * Storefront reads: only active products, never cost prices. Pages call the cached versions in
 * storefront-cache.ts.
 */
import 'server-only';
import { and, asc, count, desc, eq, gte, inArray, lte, ne, or, sql, type SQL } from 'drizzle-orm';
import { getStorage } from '@/adapters/storage';
import { config } from '@/config';
import type { Paginated, ProductCardData } from '@/core/types';
import { db } from '@/db/client';
import {
  categories,
  inventoryMovements,
  productImages,
  products,
  productVariants,
  sizeCharts,
} from '@/db/schema';
import { contains, paginate } from '@/lib/db-helpers';
import { percentOff } from '@/lib/money';
import { descendantIds, flattenTree } from './category-tree';
import { toPrefixQuery } from './search';
import {
  DISCOUNT_BUCKETS,
  PRODUCTS_PER_PAGE,
  type ProductFilters,
  type ProductSort,
} from './storefront-filters';
import { COLOR, SIZE } from './variants';

const imageUrl = (key: string) => getStorage().getPublicUrl(key);

function variantInStock() {
  const { trackStock, allowBackorder } = config.commerce.inventory;
  return trackStock && !allowBackorder ? sql`${productVariants.stock} > 0` : sql`true`;
}

/** The variant a card shows: cheapest first, then the highest MRP. */
const cheapestVariant = () =>
  db
    .select({
      price: productVariants.price,
      mrp: sql<number | null>`${productVariants.compareAtPrice}`.as('mrp'),
    })
    .from(productVariants)
    .where(eq(productVariants.productId, products.id))
    .orderBy(asc(productVariants.price), sql`${productVariants.compareAtPrice} desc nulls last`)
    .limit(1)
    .as('cheapest');

type Cheapest = ReturnType<typeof cheapestVariant>;

/** Same rounding as percentOff(): whole percent, rounded down. */
const discountOf = ({ price, mrp }: Cheapest) =>
  sql`case when ${mrp} > ${price} then (${mrp} - ${price})::bigint * 100 / ${mrp} else 0 end`;

const soldUnits = sql`(
  select coalesce(-sum(${inventoryMovements.delta}), 0) from ${inventoryMovements}
  inner join ${productVariants} on ${productVariants.id} = ${inventoryMovements.variantId}
  where ${productVariants.productId} = ${products.id}
    and ${inventoryMovements.reason} in ('sale', 'cancel', 'return')
    and ${inventoryMovements.reference} is not null)`;

// ── Listing conditions ───────────────────────────────────────────────

export type ListingScope = { categoryIds?: string[]; q?: string };

/** Products in a category and/or matching the search text: the base of listings and facets. */
async function scopeCondition({ categoryIds, q }: ListingScope) {
  const base = and(
    eq(products.status, 'active'),
    categoryIds ? inArray(products.categoryId, categoryIds) : undefined,
  )!;
  if (!q) return { where: base, rank: undefined };

  const query = toPrefixQuery(q);
  if (query) {
    const tsquery = sql`to_tsquery('simple', ${query})`;
    const match = and(base, sql`${products.searchVector} @@ ${tsquery}`)!;
    const [found] = await db.select({ id: products.id }).from(products).where(match).limit(1);
    if (found) return { where: match, rank: sql`ts_rank(${products.searchVector}, ${tsquery})` };
  }
  // Substring match as a fallback, e.g. "xford" for "Oxford".
  const fallback = or(contains(products.name, q), contains(products.brand, q));
  return { where: and(base, fallback)!, rank: undefined };
}

function filterCondition(filters: ProductFilters, cheapest: Cheapest) {
  // Shoppers browsing "Men" or "Women" also expect unisex items.
  const genders = filters.genders.some((g) => g === 'men' || g === 'women')
    ? [...filters.genders, 'unisex']
    : filters.genders;
  const anyOf = (name: string, values: string[]) =>
    values.length
      ? or(
          ...values.map(
            (value) =>
              sql`${productVariants.optionValues} @> ${JSON.stringify({ [name]: value })}::jsonb`,
          ),
        )
      : undefined;
  // Size and color must match the same variant, and it must be in stock.
  const needsVariant = filters.sizes.length || filters.colors.length || filters.inStock;

  return and(
    genders.length
      ? inArray(products.gender, genders as (typeof products.gender.enumValues)[number][])
      : undefined,
    filters.productType ? eq(products.productType, filters.productType) : undefined,
    filters.brands.length ? inArray(products.brand, filters.brands) : undefined,
    needsVariant
      ? sql`exists (select 1 from ${productVariants} where ${and(
          eq(productVariants.productId, products.id),
          variantInStock(),
          anyOf(SIZE, filters.sizes),
          anyOf(COLOR, filters.colors),
        )})`
      : undefined,
    filters.minPrice !== undefined ? gte(cheapest.price, filters.minPrice) : undefined,
    filters.maxPrice !== undefined ? lte(cheapest.price, filters.maxPrice) : undefined,
    filters.minDiscount ? sql`${discountOf(cheapest)} >= ${filters.minDiscount}` : undefined,
  );
}

function sortOrder(sort: ProductSort, cheapest: Cheapest, rank?: SQL): SQL[] {
  const bySort: Record<ProductSort, SQL[]> = {
    newest: [],
    price_asc: [asc(cheapest.price)],
    price_desc: [desc(cheapest.price)],
    discount: [desc(discountOf(cheapest))],
    popular: [desc(soldUnits)],
    relevance: rank ? [desc(rank)] : [],
  };
  return [...bySort[sort], desc(products.createdAt), asc(products.id)];
}

// ── Product cards ────────────────────────────────────────────────────

/** Primary and hover image per product. */
async function cardImages(ids: string[]) {
  const rows = ids.length
    ? await db
        .select({
          productId: productImages.productId,
          key: productImages.storageKey,
          alt: productImages.alt,
          color: productImages.color,
        })
        .from(productImages)
        .where(inArray(productImages.productId, ids))
        .orderBy(asc(productImages.position))
    : [];
  return new Map(
    ids.map((id) => {
      const [first, ...rest] = rows.filter((row) => row.productId === id);
      const hover = rest.find((row) => row.color === first?.color) ?? rest[0];
      return [
        id,
        {
          image: first ? { url: imageUrl(first.key), alt: first.alt } : null,
          hoverImageUrl: hover ? imageUrl(hover.key) : null,
        },
      ];
    }),
  );
}

async function findCards(
  cheapest: Cheapest,
  where: SQL,
  order: SQL[],
  limit: number,
  offset = 0,
): Promise<ProductCardData[]> {
  const rows = await db
    .select({
      id: products.id,
      slug: products.slug,
      name: products.name,
      brand: products.brand,
      options: products.options,
      price: cheapest.price,
      mrp: cheapest.mrp,
      ratingAvg: products.ratingAvg,
      ratingCount: products.ratingCount,
      quickAddVariantId: sql<string | null>`(
        select case when count(*) = 1 then min(${productVariants.id}::text) end
        from ${productVariants} where ${productVariants.productId} = ${products.id})`,
      inStock: sql<boolean>`exists (select 1 from ${productVariants} where ${and(
        eq(productVariants.productId, products.id),
        variantInStock(),
      )})`,
    })
    .from(products)
    .innerJoinLateral(cheapest, sql`true`)
    .where(where)
    .orderBy(...order)
    .limit(limit)
    .offset(offset);
  const images = await cardImages(rows.map((row) => row.id));
  return rows.map(({ options, ...row }) => ({
    ...row,
    ...images.get(row.id)!,
    colors: options.find((o) => o.name === COLOR)?.values ?? [],
  }));
}

export async function listStorefrontProducts(
  filters: ProductFilters,
  categoryIds?: string[],
): Promise<Paginated<ProductCardData>> {
  const scope = await scopeCondition({ categoryIds, q: filters.q });
  const cheapest = cheapestVariant();
  const where = and(scope.where, filterCondition(filters, cheapest))!;
  return paginate(
    { page: filters.page, pageSize: PRODUCTS_PER_PAGE },
    (limit, offset) =>
      findCards(cheapest, where, sortOrder(filters.sort, cheapest, scope.rank), limit, offset),
    async () => {
      const [row] = await db
        .select({ n: count() })
        .from(products)
        .innerJoinLateral(cheapest, sql`true`)
        .where(where);
      return row!.n;
    },
  );
}

/** A fixed-size row of active products, e.g. for the home page. */
async function productRow(condition: SQL | undefined, sort: ProductSort, limit: number) {
  const cheapest = cheapestVariant();
  return findCards(
    cheapest,
    and(eq(products.status, 'active'), condition)!,
    sortOrder(sort, cheapest),
    limit,
  );
}

export const getFeaturedProducts = (limit = 8) =>
  productRow(eq(products.isFeatured, true), 'newest', limit);

export const getNewArrivals = (limit = 8) => productRow(undefined, 'newest', limit);

/** Ranked by units sold; empty until there are sales. */
export const getBestSellers = (limit = 8) => productRow(sql`${soldUnits} > 0`, 'popular', limit);

/** Same category and gender, excluding the product itself. */
export const getRelatedProducts = (
  product: { id: string; categoryId: string; gender: StorefrontProduct['gender'] },
  limit = 8,
) =>
  productRow(
    and(
      eq(products.categoryId, product.categoryId),
      product.gender ? eq(products.gender, product.gender) : undefined,
      ne(products.id, product.id),
    ),
    'popular',
    limit,
  );

/** Cards for chosen products (wishlist, recently viewed), in the given order. */
export async function getProductCardsByIds(ids: string[]): Promise<ProductCardData[]> {
  if (ids.length === 0) return [];
  const cheapest = cheapestVariant();
  const cards = await findCards(
    cheapest,
    and(eq(products.status, 'active'), inArray(products.id, ids))!,
    [asc(products.id)],
    ids.length,
  );
  const byId = new Map(cards.map((card) => [card.id, card]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

export async function suggestProducts(q: string, limit = 6) {
  const scope = await scopeCondition({ q });
  const cheapest = cheapestVariant();
  const cards = await findCards(
    cheapest,
    scope.where,
    sortOrder('relevance', cheapest, scope.rank),
    limit,
  );
  return cards.map(({ name, slug, image, price, mrp }) => ({ name, slug, image, price, mrp }));
}

export type Suggestion = Awaited<ReturnType<typeof suggestProducts>>[number];

// ── Facets ───────────────────────────────────────────────────────────

export type Facets = {
  genders: string[];
  productTypes: string[];
  sizes: string[];
  colors: { value: string; swatch?: string }[];
  brands: string[];
  price: { min: number; max: number } | null;
  discounts: number[];
};

/** Position in a preferred list; unknown values go last. */
const rankIn = (list: string[], value: string) => {
  const index = list.indexOf(value);
  return index === -1 ? list.length : index;
};
const orderedBy = (list: string[]) => (a: string, b: string) =>
  rankIn(list, a) - rankIn(list, b) || a.localeCompare(b);

/** Filter choices available within a category and/or search. */
export async function getFacets(scope: ListingScope): Promise<Facets> {
  const { where } = await scopeCondition(scope);
  const cheapest = cheapestVariant();
  const [rows, variants] = await Promise.all([
    db
      .select({
        brand: products.brand,
        gender: products.gender,
        productType: products.productType,
        options: products.options,
        price: cheapest.price,
        mrp: cheapest.mrp,
      })
      .from(products)
      .innerJoinLateral(cheapest, sql`true`)
      .where(where),
    db
      .selectDistinct({
        size: sql<string | null>`${productVariants.optionValues}->>'Size'`,
        color: sql<string | null>`${productVariants.optionValues}->>'Color'`,
      })
      .from(productVariants)
      .innerJoin(products, eq(products.id, productVariants.productId))
      .where(and(where, variantInStock())),
  ]);

  const unique = (values: (string | null)[]) => [...new Set(values.filter((v) => v !== null))];
  const swatches = new Map(
    rows.flatMap((r) =>
      r.options.filter((o) => o.name === COLOR).flatMap((o) => o.values.map((v) => [v.value, v])),
    ),
  );
  const sizeOrder = Object.values(config.catalog.productTypes).flatMap((t) => t.sizes);
  const prices = rows.map((r) => r.price);
  const maxDiscount = Math.max(0, ...rows.map((r) => percentOff(r.price, r.mrp ?? 0)));

  return {
    genders: unique(rows.map((r) => r.gender)).sort(orderedBy(config.catalog.genders)),
    productTypes: unique(rows.map((r) => r.productType)).sort(
      orderedBy(Object.keys(config.catalog.productTypes)),
    ),
    sizes: unique(variants.map((v) => v.size)).sort(orderedBy(sizeOrder)),
    colors: unique(variants.map((v) => v.color))
      .sort(orderedBy(Object.keys(config.catalog.colorSwatches)))
      .map((value) => ({
        value,
        swatch: swatches.get(value)?.swatch ?? config.catalog.colorSwatches[value],
      })),
    brands: unique(rows.map((r) => r.brand)).sort((a, b) => a.localeCompare(b)),
    price: prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : null,
    discounts: DISCOUNT_BUCKETS.filter((bucket) => bucket <= maxDiscount),
  };
}

// ── Categories ───────────────────────────────────────────────────────

/** Visible categories in menu order. Children of hidden categories are hidden too. */
export async function getCategoryMenu() {
  const rows = await db
    .select({
      id: categories.id,
      parentId: categories.parentId,
      name: categories.name,
      slug: categories.slug,
      position: categories.position,
      description: categories.description,
      imageKey: categories.imageKey,
      seoTitle: categories.seoTitle,
      seoDescription: categories.seoDescription,
    })
    .from(categories)
    .where(eq(categories.isActive, true));
  const hrefs = new Map<string, string>();
  // flattenTree walks from the roots, so parents always come first.
  return flattenTree(rows).map(({ imageKey, ...row }) => {
    const parent = row.parentId ? hrefs.get(row.parentId) : '/categories';
    const href = `${parent}/${row.slug}`;
    hrefs.set(row.id, href);
    return { ...row, href, imageUrl: imageKey ? imageUrl(imageKey) : null };
  });
}

export type MenuCategory = Awaited<ReturnType<typeof getCategoryMenu>>[number];

/** The category and its visible ancestors, root first. */
function categoryTrail(menu: MenuCategory[], id: string | null): { name: string; href: string }[] {
  const category = menu.find((c) => c.id === id);
  if (!category) return [];
  return [...categoryTrail(menu, category.parentId), { name: category.name, href: category.href }];
}

/** Resolve /categories/a/b; null unless the whole path matches visible categories. */
export async function getCategoryByPath(slugs: string[]) {
  const menu = await getCategoryMenu();
  const href = `/categories/${slugs.join('/')}`;
  const category = menu.find((c) => c.href === href);
  if (!category) return null;
  return {
    ...category,
    trail: categoryTrail(menu, category.id),
    children: menu.filter((c) => c.parentId === category.id),
    ids: [category.id, ...descendantIds(menu, category.id)],
  };
}

// ── Product page ─────────────────────────────────────────────────────

/** Stock sent to the browser is capped: enough for "Only N left" and the quantity picker. */
const stockCap = () => Math.max(10, config.commerce.inventory.lowStockThreshold + 1);

export async function getProductBySlug(slug: string) {
  const product = await db.query.products.findFirst({
    where: and(eq(products.slug, slug), eq(products.status, 'active')),
    with: {
      variants: { orderBy: asc(productVariants.position) },
      images: { orderBy: asc(productImages.position) },
      sizeChart: true,
      category: true,
    },
  });
  if (!product) return null;

  const [menu, categoryChart] = await Promise.all([
    getCategoryMenu(),
    !product.sizeChart && product.category.sizeChartId
      ? db.query.sizeCharts.findFirst({ where: eq(sizeCharts.id, product.category.sizeChartId) })
      : undefined,
  ]);
  const chart = product.sizeChart ?? categoryChart;

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    brand: product.brand,
    shortDescription: product.shortDescription,
    description: product.description,
    categoryId: product.categoryId,
    productType: product.productType,
    gender: product.gender,
    attributes: product.attributes,
    options: product.options,
    tags: product.tags,
    countryOfOrigin: product.countryOfOrigin ?? config.legal.defaultCountryOfOrigin,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    ratingAvg: product.ratingAvg,
    ratingCount: product.ratingCount,
    trail: categoryTrail(menu, product.categoryId),
    variants: product.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      optionValues: v.optionValues,
      price: v.price,
      mrp: v.compareAtPrice,
      stock: Math.min(v.stock, stockCap()),
    })),
    images: product.images.map((i) => ({
      url: imageUrl(i.storageKey),
      alt: i.alt,
      color: i.color,
    })),
    sizeChart: chart
      ? {
          name: chart.name,
          unit: chart.unit,
          columns: chart.columns,
          rows: chart.rows,
          notes: chart.notes,
          imageUrl: chart.imageKey ? imageUrl(chart.imageKey) : null,
        }
      : null,
  };
}

export type StorefrontProduct = NonNullable<Awaited<ReturnType<typeof getProductBySlug>>>;

/** Pages listed in sitemap.xml. */
export async function getSitemapEntries() {
  const [items, menu] = await Promise.all([
    db
      .select({ slug: products.slug, updatedAt: products.updatedAt })
      .from(products)
      .where(eq(products.status, 'active')),
    getCategoryMenu(),
  ]);
  return { products: items, categories: menu.map((c) => c.href) };
}
