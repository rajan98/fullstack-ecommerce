import { describe, expect, it } from 'vitest';
import { parseProductCsv, CSV_COLUMNS } from './csv-format';
import { planImport, type Catalog, type ExistingProduct } from './import-plan';
import { toCsv } from '@/lib/csv';

const tee: ExistingProduct = {
  id: 'p1',
  slug: 'tee',
  name: 'Tee',
  categoryId: 'c1',
  productType: 'apparel',
  gender: 'men',
  brand: null,
  status: 'active',
  tags: ['cotton', 'summer'],
  hsnCode: null,
  taxClass: null,
  options: [{ name: 'Size', values: [{ value: 'M' }] }],
  variants: [
    {
      id: 'v1',
      sku: 'TEE-M',
      optionValues: { Size: 'M' },
      price: 49900,
      compareAtPrice: null,
      stock: -1,
      weightGrams: null,
      position: 0,
    },
  ],
};

const catalog: Catalog = {
  products: new Map([['tee', tee]]),
  skuOwners: new Map([['TEE-M', 'tee']]),
  categoryIds: new Map([['tees', 'c1']]),
};

const row = (changes: Partial<Record<(typeof CSV_COLUMNS)[number], string>> = {}) => {
  const values: Record<(typeof CSV_COLUMNS)[number], string> = {
    handle: 'tee',
    name: 'Tee',
    category: 'tees',
    product_type: 'apparel',
    gender: 'men',
    brand: '',
    status: 'active',
    tags: 'cotton, summer',
    hsn_code: '',
    tax_class: '',
    sku: 'TEE-M',
    color: '',
    size: 'M',
    price: '499.00',
    mrp: '',
    stock: '-1',
    exported_stock: '-1',
    weight_grams: '',
    ...changes,
  };
  return CSV_COLUMNS.map((column) => values[column]);
};

const plan = (...rows: string[][]) => {
  const parsed = parseProductCsv(toCsv([...CSV_COLUMNS], rows));
  const planned = planImport(parsed.rows, catalog);
  return { ...planned, errors: [...parsed.errors, ...planned.errors] };
};

describe('product CSV', () => {
  it('changes nothing when an export is imported unchanged', () => {
    const result = plan(row());
    expect(result.errors).toEqual([]);
    expect(result.rows[0]!.action).toBe('no change');
    expect(result.updates).toEqual([]);
  });

  it('plans price, stock and new variant changes', () => {
    const result = plan(
      row({ price: '₹449', stock: '5' }),
      row({ sku: 'tee-l', size: 'L', stock: '2' }),
    );
    expect(result.errors).toEqual([]);
    expect(result.updates[0]).toMatchObject({
      variants: [{ id: 'v1', fields: { price: 44900 }, stockDelta: 6 }],
      added: [{ sku: 'TEE-L', title: 'L', stock: 2, position: 1 }],
      options: [{ name: 'Size', values: [{ value: 'M' }, { value: 'L' }] }],
    });
  });

  it('never undoes stock changes made since the export', () => {
    // Exported at 3, now -1 after sales: a price-only edit leaves stock alone.
    const priceOnly = plan(row({ price: '449', stock: '3', exported_stock: '3' }));
    expect(priceOnly.errors).toEqual([]);
    expect(priceOnly.updates[0]!.variants[0]).toMatchObject({ stockDelta: 0 });
    const stale = plan(row({ stock: '10', exported_stock: '3' }));
    expect(stale.errors[0]!.message).toContain('Export again');
    expect(plan(row({ stock: '-5' })).errors[0]!.message).toContain('below zero');
  });

  it('creates new products with their options', () => {
    const result = plan(
      row({ handle: 'polo', name: 'Polo', sku: 'POLO-M', color: 'Navy', stock: '3', status: '' }),
    );
    expect(result.newProducts[0]).toMatchObject({
      slug: 'polo',
      status: 'draft',
      options: [
        { name: 'Color', values: [{ value: 'Navy', swatch: '#1F2A44' }] },
        { name: 'Size', values: [{ value: 'M' }] },
      ],
    });
  });

  it('reports bad rows with their line numbers', () => {
    const result = plan(
      row({ price: 'free' }),
      row({ sku: 'TEE-X', size: 'M' }),
      row({ handle: 'other', sku: 'TEE-M', category: 'missing' }),
    );
    expect(result.errors.map((e) => `${e.line} ${e.message}`)).toEqual([
      expect.stringMatching(/^2 price:/),
      expect.stringMatching(/^3 .*already exists/),
      expect.stringMatching(/^4 SKU belongs/),
      expect.stringMatching(/^4 No category/),
    ]);
  });

  it('refuses a file with missing columns', () => {
    expect(parseProductCsv('handle,sku\ntee,TEE-M').errors[0]!.message).toContain(
      'Missing columns',
    );
  });
});
