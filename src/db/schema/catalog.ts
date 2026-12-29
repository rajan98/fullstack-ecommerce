/** Catalog tables: categories, products, variants, images, size charts, inventory history (specs §7.2). */
import { relations, sql, type SQL } from 'drizzle-orm';
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { createdAt, id, money, timestamps } from '../columns';

export const productStatus = pgEnum('product_status', ['draft', 'active', 'archived']);
export const gender = pgEnum('gender', ['men', 'women', 'kids', 'unisex']);
export const sizeChartUnit = pgEnum('size_chart_unit', ['in', 'cm']);
export const inventoryReason = pgEnum('inventory_reason', [
  'initial',
  'restock',
  'sale',
  'cancel',
  'adjustment',
  'return',
]);

/** A product option such as Color or Size; colors carry a swatch hex. */
export type ProductOption = { name: string; values: { value: string; swatch?: string }[] };

const tsvector = customType<{ data: string }>({ dataType: () => 'tsvector' });

export const sizeCharts = pgTable('size_charts', {
  id: id(),
  name: text('name').notNull(),
  productType: text('product_type').notNull(),
  unit: sizeChartUnit('unit').notNull(),
  columns: text('columns').array().notNull(),
  rows: jsonb('rows').$type<string[][]>().notNull(),
  imageKey: text('image_key'),
  notes: text('notes'),
  ...timestamps,
}).enableRLS();

export const categories = pgTable(
  'categories',
  {
    id: id(),
    parentId: uuid('parent_id').references((): AnyPgColumn => categories.id, {
      onDelete: 'restrict',
    }),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description'),
    imageKey: text('image_key'),
    productType: text('product_type'),
    sizeChartId: uuid('size_chart_id').references(() => sizeCharts.id, { onDelete: 'set null' }),
    position: integer('position').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    ...timestamps,
  },
  (t) => [
    index('categories_parent_idx').on(t.parentId),
    index('categories_size_chart_idx').on(t.sizeChartId),
  ],
).enableRLS();

export const products = pgTable(
  'products',
  {
    id: id(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    shortDescription: text('short_description'),
    description: text('description'),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    brand: text('brand'),
    /** Key of config.catalog.productTypes. */
    productType: text('product_type').notNull(),
    gender: gender('gender'),
    attributes: jsonb('attributes').$type<Record<string, string>>().notNull().default({}),
    taxClass: text('tax_class'),
    hsnCode: text('hsn_code'),
    sizeChartId: uuid('size_chart_id').references(() => sizeCharts.id, { onDelete: 'set null' }),
    countryOfOrigin: text('country_of_origin'),
    tags: text('tags')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    status: productStatus('status').notNull().default('draft'),
    isFeatured: boolean('is_featured').notNull().default(false),
    options: jsonb('options').$type<ProductOption[]>().notNull().default([]),
    ratingAvg: numeric('rating_avg', { precision: 2, scale: 1, mode: 'number' })
      .notNull()
      .default(0),
    ratingCount: integer('rating_count').notNull().default(0),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    // Name (A); brand, tags, option values and audience (B); descriptions (C).
    // immutable_array_to_string comes from the first migration (array_to_string is only STABLE).
    searchVector: tsvector('search_vector').generatedAlwaysAs(
      (): SQL => sql`
        setweight(to_tsvector('simple', coalesce(${products.name}, '')), 'A') ||
        setweight(to_tsvector('simple', coalesce(${products.brand}, '') || ' ' || public.immutable_array_to_string(${products.tags}, ' ')), 'B') ||
        setweight(jsonb_to_tsvector('simple', jsonb_path_query_array(${products.options}, '$[*].values[*].value'), '["string"]'), 'B') ||
        setweight(to_tsvector('simple', case ${products.gender} when 'men' then 'men' when 'women' then 'women' when 'kids' then 'kids' when 'unisex' then 'unisex men women' else '' end), 'B') ||
        setweight(to_tsvector('simple', coalesce(${products.shortDescription}, '') || ' ' || coalesce(${products.description}, '')), 'C')`,
    ),
    ...timestamps,
  },
  (t) => [
    index('products_category_idx').on(t.categoryId),
    index('products_size_chart_idx').on(t.sizeChartId),
    index('products_status_idx').on(t.status),
    index('products_gender_idx').on(t.gender),
    index('products_type_idx').on(t.productType),
    index('products_featured_idx').on(t.isFeatured),
    index('products_created_idx').on(t.createdAt),
    index('products_search_idx').using('gin', t.searchVector),
  ],
).enableRLS();

export const productVariants = pgTable(
  'product_variants',
  {
    id: id(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    sku: text('sku').notNull().unique(),
    title: text('title').notNull(),
    optionValues: jsonb('option_values').$type<Record<string, string>>().notNull().default({}),
    /** Selling price; tax-inclusive when config.tax.pricesIncludeTax. */
    price: money('price').notNull(),
    /** MRP. */
    compareAtPrice: money('compare_at_price'),
    costPrice: money('cost_price'),
    stock: integer('stock').notNull().default(0),
    weightGrams: integer('weight_grams'),
    isDefault: boolean('is_default').notNull().default(false),
    position: integer('position').notNull().default(0),
    ...timestamps,
  },
  (t) => [
    index('product_variants_product_idx').on(t.productId),
    index('product_variants_option_values_idx').using('gin', t.optionValues),
  ],
).enableRLS();

export const productImages = pgTable(
  'product_images',
  {
    id: id(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    /** Color option value this image shows; null = all colors. */
    color: text('color'),
    storageKey: text('storage_key').notNull(),
    alt: text('alt').notNull(),
    position: integer('position').notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index('product_images_product_color_idx').on(t.productId, t.color)],
).enableRLS();

export const inventoryMovements = pgTable(
  'inventory_movements',
  {
    id: id(),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'cascade' }),
    delta: integer('delta').notNull(),
    reason: inventoryReason('reason').notNull(),
    /** Order id for sales, cancellations and returns. */
    reference: text('reference'),
    note: text('note'),
    createdBy: text('created_by'),
    createdAt: createdAt(),
  },
  (t) => [
    index('inventory_movements_variant_idx').on(t.variantId),
    index('inventory_movements_created_idx').on(t.createdAt),
  ],
).enableRLS();

export const categoriesRelations = relations(categories, ({ one, many }) => ({
  parent: one(categories, {
    fields: [categories.parentId],
    references: [categories.id],
    relationName: 'categoryTree',
  }),
  children: many(categories, { relationName: 'categoryTree' }),
  sizeChart: one(sizeCharts, { fields: [categories.sizeChartId], references: [sizeCharts.id] }),
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  sizeChart: one(sizeCharts, { fields: [products.sizeChartId], references: [sizeCharts.id] }),
  variants: many(productVariants),
  images: many(productImages),
}));

export const productVariantsRelations = relations(productVariants, ({ one, many }) => ({
  product: one(products, { fields: [productVariants.productId], references: [products.id] }),
  movements: many(inventoryMovements),
}));

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, { fields: [productImages.productId], references: [products.id] }),
}));

export const inventoryMovementsRelations = relations(inventoryMovements, ({ one }) => ({
  variant: one(productVariants, {
    fields: [inventoryMovements.variantId],
    references: [productVariants.id],
  }),
}));
