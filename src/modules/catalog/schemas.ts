/** Zod schemas for catalog forms and actions. */
import { z } from 'zod';
import { config } from '@/config';
import { slugSchema, uuidSchema } from '@/lib/validation';
import { COLOR, SIZE, variantKey } from './variants';

const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`);
const required = (message: string, max: number) => text(max).min(1, message);
const optionalId = z.union([z.literal(''), z.uuid()], { error: 'Choose from the list' });
const hex = z.string().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Use a hex color');

const productTypeSchema = z
  .string()
  .refine((key) => key in config.catalog.productTypes, 'Choose a product type');

/** A key returned by the upload action. */
export const imageKeySchema = z
  .string()
  .regex(/^(products|categories|size-charts)\/[0-9a-f-]+\/[0-9a-f-]+\.webp$/, 'Invalid image');
const optionalImageKey = z.union([z.literal(''), imageKeySchema]);

export const uploadImageSchema = z
  .instanceof(FormData)
  .transform((data) => ({ file: data.get('file'), folder: data.get('folder') }))
  .pipe(
    z.object({
      file: z.instanceof(File, { error: 'Choose an image' }),
      folder: z.enum(['products', 'categories', 'size-charts']),
    }),
  );

export const idSchema = z.object({ id: uuidSchema });
export const idsSchema = z.object({ ids: z.array(uuidSchema).min(1).max(100) });

export const MAX_CSV_CHARS = 2_000_000;
export const importSchema = z.object({
  csv: z.string().min(1, 'Choose a file').max(MAX_CSV_CHARS, 'The file is too large'),
});

// ── Categories ───────────────────────────────────────────────────────
export const categoryInputSchema = z.object({
  name: required('Enter a name', 80),
  slug: slugSchema,
  parentId: optionalId,
  description: text(2000),
  productType: z.union([z.literal(''), productTypeSchema]),
  sizeChartId: optionalId,
  imageKey: optionalImageKey,
  isActive: z.boolean(),
  seoTitle: text(70),
  seoDescription: text(160),
});
export const categoryUpdateSchema = categoryInputSchema.extend({ id: uuidSchema });
export type CategoryInput = z.output<typeof categoryInputSchema>;

// ── Size charts ──────────────────────────────────────────────────────
const sizeChartFields = z.object({
  name: required('Enter a name', 80),
  productType: productTypeSchema,
  unit: z.enum(['in', 'cm']),
  columns: z.array(required('Name the column', 30)).min(2, 'Add at least two columns').max(8),
  rows: z
    .array(z.array(text(20)))
    .min(1, 'Add at least one size')
    .max(30),
  imageKey: optionalImageKey,
  notes: text(500),
});

function checkRows(chart: { columns: string[]; rows: string[][] }, ctx: z.RefinementCtx) {
  chart.rows.forEach((row, i) => {
    if (row.length !== chart.columns.length) {
      ctx.addIssue({ code: 'custom', path: ['rows', i], message: 'Row does not match columns' });
    } else if (!row[0]) {
      ctx.addIssue({ code: 'custom', path: ['rows', i, 0], message: 'Enter the size' });
    }
  });
}

export const sizeChartInputSchema = sizeChartFields.superRefine(checkRows);
export const sizeChartUpdateSchema = sizeChartFields
  .extend({ id: uuidSchema })
  .superRefine(checkRows);
export type SizeChartInput = z.output<typeof sizeChartInputSchema>;

// ── Products ─────────────────────────────────────────────────────────
const optionSchema = z.object({
  name: z.enum([COLOR, SIZE]),
  values: z
    .array(z.object({ value: required('Enter a value', 30), swatch: hex.optional() }))
    .max(30),
});

const paise = z.number().int().nullable();
const price = paise.transform((value, ctx) => {
  if (value === null || value <= 0) {
    ctx.addIssue({ code: 'custom', message: 'Enter a price' });
    return z.NEVER;
  }
  return value;
});

const variantSchema = z.object({
  id: uuidSchema.optional(),
  optionValues: z.record(z.string(), z.string()),
  sku: required('Enter a SKU', 80).toUpperCase(),
  price,
  compareAtPrice: paise,
  costPrice: paise,
  /** Opening stock of a new variant; ignored for saved ones (see adjustStock). */
  stock: z.number().int(),
  weightGrams: z.number().int().positive().nullable(),
});

const productFields = z.object({
  name: required('Enter a name', 120),
  slug: slugSchema,
  productType: productTypeSchema,
  gender: z.union([z.literal(''), z.enum(['men', 'women', 'kids', 'unisex'])]),
  categoryId: z.uuid('Choose a category'),
  brand: text(60),
  shortDescription: text(300),
  description: text(10_000),
  /** Comma separated in the form. */
  tags: text(500).transform((value) => [
    ...new Set(
      value
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ]),
  // Untouched attribute inputs have no value yet.
  attributes: z.record(z.string(), text(200).prefault('')),
  options: z.array(optionSchema).max(2),
  variants: z.array(variantSchema).min(1, 'Add at least one variant').max(200),
  images: z
    .array(
      z.object({
        key: imageKeySchema,
        color: z.string(),
        alt: required('Describe the photo (alt text)', 150),
      }),
    )
    .max(30),
  taxClass: z.union([
    z.literal(''),
    z.string().refine((key) => key in config.tax.gst.classes, 'Unknown tax class'),
  ]),
  hsnCode: z.union([z.literal(''), z.string().regex(/^\d{4,8}$/, 'HSN has 4–8 digits')]),
  sizeChartId: optionalId,
  countryOfOrigin: text(60),
  seoTitle: text(70),
  seoDescription: text(160),
  status: z.enum(['draft', 'active', 'archived']),
  isFeatured: z.boolean(),
});

/** Rules that span several fields. */
function checkProduct(product: z.output<typeof productFields>, ctx: z.RefinementCtx) {
  const issue = (path: (string | number)[], message: string) =>
    ctx.addIssue({ code: 'custom', path, message });
  const options = product.options.filter((o) => o.values.length > 0);
  const colors = options.find((o) => o.name === COLOR)?.values.map((v) => v.value) ?? [];
  const seenCombos = new Set<string>();
  const seenSkus = new Set<string>();

  product.variants.forEach((variant, i) => {
    const names = Object.keys(variant.optionValues);
    const matches =
      names.length === options.length &&
      options.every((o) => o.values.some((v) => v.value === variant.optionValues[o.name]));
    const combo = variantKey(variant.optionValues);
    if (!matches || seenCombos.has(combo)) {
      issue(['variants', i, 'sku'], 'Variant does not match the options');
    }
    seenCombos.add(combo);

    if (seenSkus.has(variant.sku)) issue(['variants', i, 'sku'], 'SKU is used twice');
    seenSkus.add(variant.sku);

    if (variant.compareAtPrice !== null && variant.compareAtPrice < variant.price) {
      issue(['variants', i, 'compareAtPrice'], 'MRP must be at least the selling price');
    }
    if (!variant.id && (variant.stock < 0 || variant.stock > 1_000_000)) {
      issue(['variants', i, 'stock'], 'Enter 0 to 10,00,000');
    }
  });

  product.images.forEach((image, i) => {
    if (image.color && !colors.includes(image.color)) {
      issue(['images', i, 'color'], 'This color is no longer an option');
    }
  });
}

export const productInputSchema = productFields.superRefine(checkProduct);
export const productUpdateSchema = productFields
  .extend({
    id: uuidSchema,
    /** `updatedAt` of the loaded product; a newer save makes the update fail. */
    version: z.number().int(),
  })
  .superRefine(checkProduct);
export type ProductFormValues = z.input<typeof productInputSchema>;
export type ProductInput = z.output<typeof productInputSchema>;

// ── Inventory ────────────────────────────────────────────────────────
export const adjustStockSchema = z.object({
  variantId: uuidSchema,
  delta: z
    .number({ error: 'Enter a quantity' })
    .int('Enter a whole number')
    .refine((n) => n !== 0, 'Enter a quantity other than 0'),
  reason: z.enum(['restock', 'adjustment', 'return']),
  note: text(200),
});
export type StockAdjustment = z.output<typeof adjustStockSchema>;
