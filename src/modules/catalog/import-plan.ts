/**
 * What importing CSV rows would change (pure). Products match by handle (slug), variants by SKU.
 * Nothing is ever deleted: variants left out of the file stay as they are.
 */
import { config } from '@/config';
import type { ProductOption } from '@/db/schema/catalog';
import { formatMoney } from '@/lib/money';
import type { CsvError, CsvRow } from './csv-format';
import { COLOR, SIZE, variantKey, variantTitle, type OptionValues } from './variants';

export type ExistingVariant = {
  id: string;
  sku: string;
  optionValues: OptionValues;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  weightGrams: number | null;
  position: number;
};

export type ExistingProduct = {
  id: string;
  slug: string;
  name: string;
  categoryId: string;
  productType: string;
  gender: string | null;
  brand: string | null;
  status: 'draft' | 'active' | 'archived';
  tags: string[];
  hsnCode: string | null;
  taxClass: string | null;
  options: ProductOption[];
  variants: ExistingVariant[];
};

export type Catalog = {
  products: Map<string, ExistingProduct>;
  /** Product slug that owns each SKU in use. */
  skuOwners: Map<string, string>;
  categoryIds: Map<string, string>;
};

export type ProductFields = {
  name: string;
  categoryId: string;
  gender: 'men' | 'women' | 'kids' | 'unisex' | null;
  brand: string | null;
  status: 'draft' | 'active' | 'archived';
  tags: string[];
  hsnCode: string | null;
  taxClass: string | null;
};

export type VariantFields = {
  price: number;
  compareAtPrice: number | null;
  weightGrams: number | null;
};

export type NewVariant = VariantFields & {
  sku: string;
  optionValues: OptionValues;
  title: string;
  stock: number;
  position: number;
};

export type ImportPlan = {
  errors: CsvError[];
  /** One line per CSV row, for the preview. */
  rows: {
    line: number;
    handle: string;
    sku: string;
    action: 'new product' | 'new variant' | 'update' | 'no change';
    changes: string[];
  }[];
  newProducts: (ProductFields & {
    slug: string;
    productType: string;
    options: ProductOption[];
    variants: NewVariant[];
  })[];
  /** Existing products with any change. */
  updates: {
    id: string;
    fields: Partial<ProductFields>;
    options?: ProductOption[];
    variants: { id: string; fields: Partial<VariantFields>; stockDelta: number }[];
    added: NewVariant[];
  }[];
};

const PRODUCT_COLUMNS = [
  'name',
  'category',
  'product_type',
  'gender',
  'brand',
  'status',
  'hsn_code',
  'tax_class',
] as const;

const swatch = (color: string) => {
  const known = config.catalog.colorSwatches as Record<string, string>;
  return known[color] ?? '#808080';
};

const optionValuesOf = (row: CsvRow): OptionValues => ({
  ...(row.color && { [COLOR]: row.color }),
  ...(row.size && { [SIZE]: row.size }),
});

/** Add the values of new variants to the options, keeping the existing order. */
function withValues(options: ProductOption[], variants: NewVariant[]): ProductOption[] {
  return options.map((option) => {
    const values = [...option.values];
    for (const variant of variants) {
      const value = variant.optionValues[option.name]!;
      if (!values.some((v) => v.value === value)) {
        values.push(option.name === COLOR ? { value, swatch: swatch(value) } : { value });
      }
    }
    return { ...option, values };
  });
}

const sameTags = (a: string[], b: string[]) =>
  a.length === b.length && a.every((t, i) => t === b[i]);

const money = (paise: number | null) => (paise === null ? '—' : formatMoney(paise));

export function planImport(rows: CsvRow[], catalog: Catalog): ImportPlan {
  const plan: ImportPlan = { errors: [], rows: [], newProducts: [], updates: [] };
  const fail = (row: CsvRow, message: string) =>
    plan.errors.push({ line: row.line, sku: row.sku, message });

  const skuLines = new Map<string, number>();
  for (const row of rows) {
    const first = skuLines.get(row.sku);
    if (first) fail(row, `SKU is also on line ${first}`);
    else skuLines.set(row.sku, row.line);
    const owner = catalog.skuOwners.get(row.sku);
    if (owner && owner !== row.handle) fail(row, `SKU belongs to the product "${owner}"`);
  }

  const byHandle = Map.groupBy(rows, (row) => row.handle);
  for (const [handle, group] of byHandle) {
    const first = group[0]!;
    for (const row of group.slice(1)) {
      const differs: string[] = PRODUCT_COLUMNS.filter((c) => row[c] !== first[c]);
      if (!sameTags(row.tags, first.tags)) differs.push('tags');
      if (differs.length) {
        fail(row, `${differs.join(', ')} must match line ${first.line} (same product)`);
      }
    }
    const categoryId = catalog.categoryIds.get(first.category);
    if (!categoryId) {
      fail(first, `No category with the slug "${first.category}"`);
      continue;
    }
    const existing = catalog.products.get(handle);
    const fields: ProductFields = {
      name: first.name,
      categoryId,
      gender: first.gender || null,
      brand: first.brand || null,
      status: first.status || existing?.status || 'draft',
      tags: first.tags,
      hsnCode: first.hsn_code || null,
      taxClass: first.tax_class || null,
    };

    const optionNames = existing
      ? existing.options.map((o) => o.name)
      : Object.keys(optionValuesOf(first));
    const bySku = new Map(existing?.variants.map((v) => [v.sku, v]));
    const combos = new Set(existing?.variants.map((v) => variantKey(v.optionValues)));
    const options = existing?.options ?? optionNames.map((name) => ({ name, values: [] }));
    let position = Math.max(-1, ...(existing?.variants.map((v) => v.position) ?? []));
    const added: NewVariant[] = [];
    const changed: ImportPlan['updates'][number]['variants'] = [];

    if (existing && first.product_type !== existing.productType) {
      fail(first, 'The product type of an existing product can’t change');
    }
    const productChanges = existing
      ? (Object.keys(fields) as (keyof ProductFields)[]).filter((key) =>
          key === 'tags'
            ? !sameTags(fields.tags, existing.tags)
            : fields[key] !== existing[key as keyof ExistingProduct],
        )
      : [];

    for (const [index, row] of group.entries()) {
      const values = optionValuesOf(row);
      const current = bySku.get(row.sku);
      const changes: string[] = [];
      if (index === 0 && productChanges.length) {
        changes.push(
          `product: ${productChanges.map((key) => (key === 'categoryId' ? 'category' : key)).join(', ')}`,
        );
      }
      if (current) {
        if (variantKey(values) !== variantKey(current.optionValues)) {
          fail(row, 'The color or size of an existing SKU can’t change');
          continue;
        }
        const update: Partial<VariantFields> = {};
        if (row.price !== current.price) {
          update.price = row.price;
          changes.push(`price ${money(current.price)} → ${money(row.price)}`);
        }
        if (row.mrp !== current.compareAtPrice) {
          update.compareAtPrice = row.mrp;
          changes.push(`MRP ${money(current.compareAtPrice)} → ${money(row.mrp)}`);
        }
        if (row.weight_grams !== current.weightGrams) {
          update.weightGrams = row.weight_grams;
          changes.push(`weight ${current.weightGrams ?? '—'} → ${row.weight_grams ?? '—'} g`);
        }
        // Stock only changes when edited in the file, and only if nothing moved it since export.
        let stockDelta = 0;
        if (row.stock !== row.exported_stock && row.stock !== current.stock) {
          if (row.exported_stock !== current.stock) {
            fail(row, `Stock is ${current.stock} now, not as exported. Export again to change it.`);
          } else if (row.stock < 0 && !config.commerce.inventory.allowBackorder) {
            fail(row, 'Stock can’t be below zero');
          } else {
            stockDelta = row.stock - current.stock;
            changes.push(`stock ${current.stock} → ${row.stock}`);
          }
        }
        if (Object.keys(update).length || stockDelta) {
          changed.push({ id: current.id, fields: update, stockDelta });
        }
        plan.rows.push({
          line: row.line,
          handle,
          sku: row.sku,
          action: changes.length ? 'update' : 'no change',
          changes,
        });
        continue;
      }
      if (
        Object.keys(values).length !== optionNames.length ||
        !optionNames.every((name) => values[name])
      ) {
        fail(row, `This product needs: ${optionNames.join(' and ') || 'no color or size'}`);
        continue;
      }
      if (combos.has(variantKey(values))) {
        fail(row, 'A variant with this color and size already exists');
        continue;
      }
      if (row.stock < 0) {
        fail(row, 'A new variant can’t start with negative stock');
        continue;
      }
      combos.add(variantKey(values));
      added.push({
        sku: row.sku,
        optionValues: values,
        title: variantTitle(values, options),
        price: row.price,
        compareAtPrice: row.mrp,
        weightGrams: row.weight_grams,
        stock: row.stock,
        position: ++position,
      });
      plan.rows.push({
        line: row.line,
        handle,
        sku: row.sku,
        action: existing ? 'new variant' : 'new product',
        changes: [...changes, `${money(row.price)}, stock ${row.stock}`],
      });
    }

    if (!existing) {
      plan.newProducts.push({
        ...fields,
        slug: handle,
        productType: first.product_type,
        options: withValues(options, added),
        variants: added,
      });
    } else if (productChanges.length || changed.length || added.length) {
      plan.updates.push({
        id: existing.id,
        fields: Object.fromEntries(productChanges.map((key) => [key, fields[key]])),
        options: added.length ? withValues(options, added) : undefined,
        variants: changed,
        added,
      });
    }
  }
  plan.errors.sort((a, b) => a.line - b.line);
  return plan;
}
