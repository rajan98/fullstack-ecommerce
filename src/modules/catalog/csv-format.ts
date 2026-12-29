/**
 * Product CSV (docs/csv-format.md): one row per variant, prices in rupees. Parsing and checking
 * each row is pure; matching rows to the catalog happens in import.ts.
 */
import Papa from 'papaparse';
import { z } from 'zod';
import { config } from '@/config';
import { moneyInputSchema, slugSchema } from '@/lib/validation';

export const CSV_COLUMNS = [
  'handle',
  'name',
  'category',
  'product_type',
  'gender',
  'brand',
  'status',
  'tags',
  'hsn_code',
  'tax_class',
  'sku',
  'color',
  'size',
  'price',
  'mrp',
  'stock',
  'exported_stock',
  'weight_grams',
] as const;

export const MAX_ROWS = 2000;

const text = (max: number) => z.string().trim().max(max, `use at most ${max} characters`);
const optionalMoney = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (!value) return null;
    const result = moneyInputSchema.safeParse(value);
    if (result.success && result.data > 0) return result.data;
    ctx.addIssue({ code: 'custom', message: 'enter an amount, e.g. 499 or 499.50' });
    return z.NEVER;
  });
const wholeNumber = (min: number, max: number) =>
  z
    .string()
    .trim()
    .regex(/^-?\d+$/, 'enter a whole number')
    .transform(Number)
    .refine((n) => n >= min && n <= max, `enter ${min} to ${max}`);

const rowSchema = z
  .object({
    handle: slugSchema,
    name: text(120).min(1, 'is required'),
    category: text(100).min(1, 'is required'),
    product_type: z
      .string()
      .trim()
      .refine((key) => key in config.catalog.productTypes, 'unknown product type'),
    gender: z.enum(['', 'men', 'women', 'kids', 'unisex'], 'use men, women, kids or unisex'),
    brand: text(60),
    status: z.enum(['', 'draft', 'active', 'archived'], 'use draft, active or archived'),
    tags: text(500).transform((value) => [
      ...new Set(
        value
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean),
      ),
    ]),
    hsn_code: z
      .string()
      .trim()
      .regex(/^(\d{4,8})?$/, 'HSN has 4–8 digits'),
    tax_class: z
      .string()
      .trim()
      .refine((key) => !key || key in config.tax.gst.classes, 'unknown tax class'),
    sku: text(80).min(1, 'is required').toUpperCase(),
    color: text(30),
    size: text(30),
    price: optionalMoney.refine((v) => v !== null, 'is required'),
    mrp: optionalMoney,
    // Negative for backordered variants (import-plan.ts checks edits).
    stock: wholeNumber(-1_000_000, 1_000_000),
    /** The stock when the file was exported; tells edits apart from sales since. */
    exported_stock: z.union([
      z.literal('').transform(() => null),
      wholeNumber(-1_000_000, 1_000_000),
    ]),
    weight_grams: z.union([z.literal('').transform(() => null), wholeNumber(1, 100_000)]),
  })
  .refine((row) => row.mrp === null || row.mrp >= (row.price ?? 0), {
    path: ['mrp'],
    message: 'must be at least the price',
  });

export type CsvRow = Omit<z.output<typeof rowSchema>, 'price'> & { price: number; line: number };
export type CsvError = { line: number; sku: string; message: string };

/** Undo the formula guard added on export ('=… → =…). */
const unguard = (value: string) => (/^'[=+\-@\t\r]/.test(value) ? value.slice(1) : value);

/** Valid rows and the problems with the others. Line numbers match a spreadsheet's. */
export function parseProductCsv(csv: string): { rows: CsvRow[]; errors: CsvError[] } {
  const parsed = Papa.parse<Record<string, string>>(csv.replace(/^\uFEFF/, ''), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim().toLowerCase(),
  });
  const fileError = (message: string) => ({ rows: [], errors: [{ line: 1, sku: '', message }] });
  const fields = parsed.meta.fields ?? [];
  // Every column is required: a missing one would otherwise clear that field.
  const missing = CSV_COLUMNS.filter((column) => !fields.includes(column));
  if (missing.length) return fileError(`Missing columns: ${missing.join(', ')}`);
  if (parsed.data.length === 0) return fileError('The file has no products');
  if (parsed.data.length > MAX_ROWS) return fileError(`Import at most ${MAX_ROWS} rows at a time`);

  const rows: CsvRow[] = [];
  const errors: CsvError[] = [];
  parsed.data.forEach((record, i) => {
    const line = i + 2;
    const input = Object.fromEntries(
      CSV_COLUMNS.map((column) => [column, unguard(record[column] ?? '')]),
    );
    const result = rowSchema.safeParse(input);
    if (result.success) {
      rows.push({ ...result.data, price: result.data.price!, line });
    } else {
      const message = result.error.issues.map((e) => `${e.path[0]?.toString()}: ${e.message}`);
      errors.push({ line, sku: input.sku ?? '', message: message.join('; ') });
    }
  });
  return { rows, errors };
}
