import { describe, expect, it } from 'vitest';
import { productInputSchema, type ProductFormValues } from './schemas';

const variant = (size: string, sku: string, price: number | null = 99900) => ({
  optionValues: { Size: size },
  sku,
  price,
  compareAtPrice: null,
  costPrice: null,
  stock: 1,
  weightGrams: null,
});

const product: ProductFormValues = {
  name: 'Polo',
  slug: 'polo',
  productType: 'apparel',
  gender: '',
  categoryId: '6f0c6a10-4a59-4a8e-9a51-1f4f4a1d2b3c',
  brand: '',
  shortDescription: '',
  description: '',
  tags: 'summer, new , summer,',
  attributes: {},
  options: [{ name: 'Size', values: [{ value: 'S' }, { value: 'M' }] }],
  variants: [variant('S', 'polo-s'), variant('M', 'polo-m')],
  images: [],
  taxClass: '',
  hsnCode: '',
  sizeChartId: '',
  countryOfOrigin: 'India',
  seoTitle: '',
  seoDescription: '',
  status: 'draft',
  isFeatured: false,
};

const errorPaths = (input: ProductFormValues) =>
  productInputSchema.safeParse(input).error?.issues.map((i) => i.path.join('.')) ?? [];

describe('productInputSchema', () => {
  it('normalizes tags, SKUs and untouched attribute inputs', () => {
    const data = productInputSchema.parse({ ...product, attributes: { material: undefined } });
    expect(data.attributes).toEqual({ material: '' });
    expect(data.tags).toEqual(['summer', 'new']);
    expect(data.variants.map((v) => v.sku)).toEqual(['POLO-S', 'POLO-M']);
  });

  it('requires a price', () => {
    expect(errorPaths({ ...product, variants: [variant('S', 'a', null)] })).toContain(
      'variants.0.price',
    );
  });

  it('limits opening stock of new variants only', () => {
    const saved = { ...variant('S', 'a'), id: product.categoryId, stock: -3 };
    expect(errorPaths({ ...product, variants: [saved, variant('M', 'b')] })).toEqual([]);
    expect(errorPaths({ ...product, variants: [{ ...variant('S', 'a'), stock: -1 }] })).toContain(
      'variants.0.stock',
    );
  });

  it('rejects MRP below price, repeated SKUs, unknown combos and stale image colors', () => {
    const paths = errorPaths({
      ...product,
      variants: [
        { ...variant('S', 'same'), compareAtPrice: 100 },
        variant('M', 'SAME'),
        variant('XL', 'other'),
      ],
      images: [
        {
          key: 'products/6f0c6a10-4a59/1f4f4a1d-2b3c.webp',
          color: 'Red',
          alt: 'Polo',
        },
      ],
    });
    expect(paths).toEqual(
      expect.arrayContaining([
        'variants.0.compareAtPrice',
        'variants.1.sku',
        'variants.2.sku',
        'images.0.color',
      ]),
    );
  });
});
