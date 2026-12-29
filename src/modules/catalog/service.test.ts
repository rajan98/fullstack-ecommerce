import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDatabaseUrl, withTestDb } from '../../../tests/helpers/db';
import type { ProductFormValues } from './schemas';

describe.skipIf(!testDatabaseUrl)('catalog service', { timeout: 60_000 }, () => {
  const run = randomUUID().slice(0, 8);
  const userId = `test-${run}`;
  const categoryIds: string[] = [];
  const productIds: string[] = [];
  let service: typeof import('./service');
  let schemas: typeof import('./schemas');
  let database: typeof import('@/db/client');
  let schema: typeof import('@/db/schema');
  let categoryId: string;

  const category = (name: string, parentId = '') =>
    schemas.categoryInputSchema.parse({
      name,
      slug: `${name}-${run}`.toLowerCase(),
      parentId,
      description: '',
      productType: '',
      sizeChartId: '',
      imageKey: '',
      isActive: true,
      seoTitle: '',
      seoDescription: '',
    });

  const form = (name: string, sizes = ['S', 'M']): ProductFormValues => ({
    name,
    slug: `${name}-${run}`.toLowerCase(),
    productType: 'apparel',
    gender: '',
    categoryId,
    brand: '',
    shortDescription: '',
    description: '',
    tags: '',
    attributes: {},
    options: [{ name: 'Size', values: sizes.map((value) => ({ value })) }],
    variants: sizes.map((size) => ({
      optionValues: { Size: size },
      sku: `${name}-${run}-${size}`,
      price: 49900,
      compareAtPrice: null,
      costPrice: null,
      stock: 5,
      weightGrams: null,
    })),
    images: [],
    taxClass: '',
    hsnCode: '',
    sizeChartId: '',
    countryOfOrigin: 'India',
    seoTitle: '',
    seoDescription: '',
    status: 'draft',
    isFeatured: false,
  });

  async function create(values: ProductFormValues) {
    const id = await service.createProduct(schemas.productInputSchema.parse(values), userId);
    productIds.push(id);
    return service.getProductForAdmin(id);
  }

  beforeAll(async () => {
    [service, schemas, database, schema] = await withTestDb(() =>
      Promise.all([
        import('./service'),
        import('./schemas'),
        import('@/db/client'),
        import('@/db/schema'),
      ]),
    );
    await database.db
      .insert(schema.user)
      .values({ id: userId, name: 'Test', email: `${userId}@example.com` });
    categoryId = await service.createCategory(category('Root'));
    categoryIds.push(categoryId);
  });

  afterAll(async () => {
    const { db } = database;
    if (productIds.length) {
      await db.delete(schema.products).where(inArray(schema.products.id, productIds));
    }
    for (const id of categoryIds.reverse()) {
      await db.delete(schema.categories).where(eq(schema.categories.id, id));
    }
    await db.delete(schema.user).where(eq(schema.user.id, userId));
    await database.sqlClient.end();
  });

  it('keeps slugs unique and reports it on the slug field', async () => {
    await create(form('Tee'));
    await expect(create({ ...form('Other'), slug: `tee-${run}` })).rejects.toMatchObject({
      fieldErrors: { slug: ['Already used'] },
    });
  });

  it('keeps variant ids and stock on update; stock only changes through adjustments', async () => {
    const before = await create(form('Shirt'));
    const values = form('Shirt');
    values.variants = before.variants.map((v, i) => ({
      ...values.variants[i]!,
      id: v.id,
      price: 59900,
      stock: 99,
    }));
    await service.updateProduct(
      before.id,
      before.updatedAt.getTime(),
      schemas.productInputSchema.parse(values),
      userId,
    );
    // A form loaded before that save must not overwrite it.
    await expect(
      service.updateProduct(
        before.id,
        before.updatedAt.getTime(),
        schemas.productInputSchema.parse(values),
        userId,
      ),
    ).rejects.toThrow('changed since you opened it');

    const after = await service.getProductForAdmin(before.id);
    expect(after.variants.map((v) => [v.id, v.price, v.stock])).toEqual(
      before.variants.map((v) => [v.id, 59900, 5]),
    );

    const [variant] = after.variants;
    const adjust = { variantId: variant!.id, reason: 'adjustment' as const, note: 'count' };
    expect(await service.adjustStock({ ...adjust, delta: -2 }, userId)).toBe(3);
    await expect(service.adjustStock({ ...adjust, delta: -4 }, userId)).rejects.toThrow(
      'below zero',
    );
    const history = await service.getStockHistory(variant!.id);
    expect(history!.movements.map((m) => [m.delta, m.reason]).sort()).toEqual([
      [-2, 'adjustment'],
      [5, 'initial'],
    ]);
  });

  it('archives instead of deleting once something was sold', async () => {
    const product = await create(form('Jeans'));
    await database.db.insert(schema.inventoryMovements).values({
      variantId: product.variants[0]!.id,
      delta: -1,
      reason: 'sale',
      reference: 'SN-TEST',
    });

    await expect(service.deleteProduct(product.id)).rejects.toThrow('Archive it instead');
    const values = form('Jeans', ['M']);
    values.variants[0]!.id = product.variants[1]!.id;
    await expect(
      service.updateProduct(
        product.id,
        product.updatedAt.getTime(),
        schemas.productInputSchema.parse(values),
        userId,
      ),
    ).rejects.toThrow("can't be removed");

    const unsold = await create(form('Shorts'));
    await service.deleteProduct(unsold.id);
    await expect(service.getProductForAdmin(unsold.id)).rejects.toThrow('not found');
  });

  it('duplicates as a draft without stock', async () => {
    const source = await create({ ...form('Kurta'), status: 'active' });
    const copyId = await service.duplicateProduct(source.id);
    productIds.push(copyId);
    const copy = await service.getProductForAdmin(copyId);

    expect(copy).toMatchObject({ status: 'draft', slug: `kurta-${run}-copy` });
    expect(copy.variants.map((v) => [v.sku, v.stock])).toEqual(
      source.variants.map((v) => [`${v.sku}-COPY`, 0]),
    );
  });

  it('prevents category loops and deleting categories in use', async () => {
    const child = await service.createCategory(category('Child', categoryId));
    categoryIds.push(child);

    await expect(service.updateCategory(categoryId, category('Root', child))).rejects.toThrow(
      'inside itself',
    );
    await expect(service.deleteCategory(categoryId)).rejects.toThrow('subcategories');
    await create({ ...form('Socks'), categoryId: child });
    await expect(service.deleteCategory(child)).rejects.toThrow('products');
  });
});
