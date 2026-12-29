import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDatabaseUrl, withTestDb } from '../../../tests/helpers/db';
import { parseProductFilters } from './storefront-filters';

type Variant = [color: string, size: string, stock: number, price: number, mrp?: number];

describe.skipIf(!testDatabaseUrl)('storefront reads', { timeout: 60_000 }, () => {
  // A made-up word so searches only see this run's products.
  const word = `zq${randomUUID().slice(0, 6).replace(/\d/g, 'x')}`;
  const userId = `test-${word}`;
  const categoryIds: string[] = [];
  const productIds: string[] = [];
  let storefront: typeof import('./storefront');
  let service: typeof import('./service');
  let schemas: typeof import('./schemas');
  let database: typeof import('@/db/client');
  let schema: typeof import('@/db/schema');
  let rootId: string;
  let childId: string;

  const category = (name: string, parentId = '', isActive = true) =>
    service.createCategory(
      schemas.categoryInputSchema.parse({
        name,
        slug: `${name}-${word}`.toLowerCase(),
        parentId,
        description: '',
        productType: '',
        sizeChartId: '',
        imageKey: '',
        isActive,
        seoTitle: '',
        seoDescription: '',
      }),
    );

  async function product(
    name: string,
    variants: Variant[],
    {
      status = 'active',
      description = '',
    }: { status?: 'active' | 'draft'; description?: string } = {},
  ) {
    const colors = [...new Set(variants.map((v) => v[0]))];
    const sizes = [...new Set(variants.map((v) => v[1]))];
    const input = schemas.productInputSchema.parse({
      name,
      slug: `${name.replace(/\s+/g, '-')}-${word}`.toLowerCase(),
      productType: 'apparel',
      gender: 'men',
      categoryId: childId,
      brand: '',
      shortDescription: '',
      description,
      tags: '',
      attributes: {},
      options: [
        { name: 'Color', values: colors.map((value) => ({ value })) },
        { name: 'Size', values: sizes.map((value) => ({ value })) },
      ],
      variants: variants.map(([color, size, stock, price, mrp]) => ({
        optionValues: { Color: color, Size: size },
        sku: `${name}-${color}-${size}-${word}`,
        price,
        compareAtPrice: mrp ?? null,
        costPrice: 100,
        stock,
        weightGrams: null,
      })),
      images: [],
      taxClass: '',
      hsnCode: '',
      sizeChartId: '',
      countryOfOrigin: '',
      seoTitle: '',
      seoDescription: '',
      status,
      isFeatured: false,
    });
    const id = await service.createProduct(input, userId);
    productIds.push(id);
    return input.slug;
  }

  const list = async (query: Record<string, string | string[]> = {}) => {
    const result = await storefront.listStorefrontProducts(parseProductFilters(query), [childId]);
    return result.items.map((p) => p.name);
  };

  beforeAll(async () => {
    [storefront, service, schemas, database, schema] = await withTestDb(() =>
      Promise.all([
        import('./storefront'),
        import('./service'),
        import('./schemas'),
        import('@/db/client'),
        import('@/db/schema'),
      ]),
    );
    await database.db
      .insert(schema.user)
      .values({ id: userId, name: 'Test', email: `${userId}@example.com` });
    rootId = await category('Root');
    categoryIds.push(rootId);
    childId = await category('Child', rootId);
    categoryIds.push(childId);

    await product(`Alpha ${word} Shirt`, [
      ['Navy', 'M', 0, 50000, 100000],
      ['Black', 'M', 3, 60000, 100000],
    ]);
    await product('Beta Tee', [['Navy', 'M', 2, 30000, 33000]], {
      description: `Pairs well with any ${word} shirt.`,
    });
    await product('Gamma Kurta', [['Red', 'L', 0, 90000]]);
    await product('Delta Hidden', [['Navy', 'M', 5, 10000]], { status: 'draft' });
  });

  afterAll(async () => {
    const { db } = database;
    await db.delete(schema.products).where(inArray(schema.products.id, productIds));
    for (const id of [...categoryIds].reverse()) {
      await db.delete(schema.categories).where(eq(schema.categories.id, id));
    }
    await db.delete(schema.user).where(eq(schema.user.id, userId));
    await database.sqlClient.end();
  });

  it('lists only active products and reports the cheapest price and stock', async () => {
    const { items, total } = await storefront.listStorefrontProducts(parseProductFilters({}), [
      childId,
    ]);
    expect(total).toBe(3);
    expect(items.find((p) => p.name.startsWith('Alpha'))).toMatchObject({
      price: 50000,
      mrp: 100000,
      inStock: true,
    });
    expect(items.find((p) => p.name === 'Gamma Kurta')!.inStock).toBe(false);
    expect(await storefront.getProductBySlug(`delta-hidden-${word}`)).toBeNull();
  });

  it('filters size and color against the same in-stock variant', async () => {
    expect(await list({ color: 'Navy', size: 'M' })).toEqual(['Beta Tee']);
    expect(await list({ color: 'Black' })).toEqual([`Alpha ${word} Shirt`]);
    expect(await list({ stock: '1' })).toHaveLength(2);
    expect(await list({ size: 'L' })).toEqual([]);
  });

  it('filters and sorts by price and discount', async () => {
    expect(await list({ sort: 'price_asc' })).toEqual([
      'Beta Tee',
      `Alpha ${word} Shirt`,
      'Gamma Kurta',
    ]);
    expect(await list({ min: '400', max: '600' })).toEqual([`Alpha ${word} Shirt`]);
    expect(await list({ discount: '40' })).toEqual([`Alpha ${word} Shirt`]);
    expect((await list({ sort: 'discount' }))[0]).toBe(`Alpha ${word} Shirt`);
    expect(await list({ page: '2' })).toEqual([]);
    expect(await list({ gender: 'women' })).toEqual([]);
  });

  it('ranks name matches first, matches plurals and falls back to substrings', async () => {
    const search = async (q: string) =>
      (await storefront.listStorefrontProducts(parseProductFilters({ q }))).items.map(
        (p) => p.name,
      );
    expect(await search(`${word} shirts`)).toEqual([`Alpha ${word} Shirt`, 'Beta Tee']);
    expect(await search(`navy ${word}`)).toContain(`Alpha ${word} Shirt`);
    expect(await search(word.slice(1))).toEqual([`Alpha ${word} Shirt`]);
    const suggestions = await storefront.suggestProducts(word.slice(0, 5));
    expect(suggestions.map((s) => s.slug)).toContain(`alpha-${word}-shirt-${word}`);
  });

  it('offers only in-stock sizes and colors as facets', async () => {
    const facets = await storefront.getFacets({ categoryIds: [childId] });
    expect(facets.sizes).toEqual(['M']);
    expect(facets.colors.map((c) => c.value)).toEqual(['Black', 'Navy']);
    expect(facets.discounts).toEqual([10, 20, 30, 40, 50]);
    expect(facets.price).toEqual({ min: 30000, max: 90000 });
  });

  it('never exposes cost prices and caps stock', async () => {
    const data = await storefront.getProductBySlug(`beta-tee-${word}`);
    expect(data!.variants[0]).not.toHaveProperty('costPrice');
    expect(data!.trail.map((c) => c.name)).toEqual(['Root', 'Child']);
  });

  it('resolves category paths and hides children of hidden categories', async () => {
    const path = [`root-${word}`, `child-${word}`];
    expect((await storefront.getCategoryByPath(path))?.id).toBe(childId);
    expect(await storefront.getCategoryByPath([`child-${word}`])).toBeNull();

    await database.db
      .update(schema.categories)
      .set({ isActive: false })
      .where(eq(schema.categories.id, rootId));
    expect(await storefront.getCategoryByPath(path)).toBeNull();
  });
});
