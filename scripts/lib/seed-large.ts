/**
 * Performance data (pnpm db:seed --large; --large-remove undoes it): 1,000 products with
 * 2 colors × 5 sizes and some sales. Every slug starts with "perf-"; images reuse one seeded file.
 */
import { randomUUID } from 'node:crypto';
import { inArray, like, sql } from 'drizzle-orm';
import { config } from '@/config';
import { db } from '@/db/client';
import {
  categories,
  inventoryMovements,
  productImages,
  products,
  productVariants,
} from '@/db/schema';

const PRODUCTS = 1000;
const BATCH = 100;
const PREFIX = 'perf-';

export async function seedLarge(): Promise<void> {
  await removeLarge();
  const categoryRows = await db
    .select({ id: categories.id, productType: categories.productType })
    .from(categories)
    .where(sql`${categories.parentId} is not null`);
  const [image] = await db.select({ key: productImages.storageKey }).from(productImages).limit(1);
  if (!categoryRows.length || !image) throw new Error('Run pnpm db:seed first');
  const colors = Object.keys(config.catalog.colorSwatches);
  const genders = ['men', 'women', 'kids', 'unisex'] as const;

  for (let start = 0; start < PRODUCTS; start += BATCH) {
    const batch = Array.from({ length: BATCH }, (_, i) => {
      const n = start + i;
      const category = categoryRows[n % categoryRows.length]!;
      const type = category.productType ?? 'apparel';
      const two = [colors[n % colors.length]!, colors[(n + 3) % colors.length]!];
      const sizes = (config.catalog.productTypes[type]?.sizes ?? ['Free Size']).slice(0, 5);
      return { n, id: randomUUID(), category, type, two, sizes };
    });
    const variants = batch.flatMap(({ n, id, two, sizes }) =>
      two.flatMap((color, c) =>
        sizes.map((size, s) => ({
          id: randomUUID(),
          productId: id,
          sku: `${PREFIX}${n}-${c}-${s}`.toUpperCase(),
          title: `${color} / ${size}`,
          optionValues: { Color: color, Size: size },
          price: 49900 + (n % 40) * 1000,
          compareAtPrice: 99900 + (n % 40) * 1000,
          stock: (n + c + s) % 13,
          position: c * sizes.length + s,
        })),
      ),
    );
    await db.transaction(async (tx) => {
      await tx.insert(products).values(
        batch.map(({ n, id, category, type, two, sizes }) => ({
          id,
          name: `Perf ${type} ${n}`,
          slug: `${PREFIX}${n}`,
          description: 'Performance test product.',
          categoryId: category.id,
          brand: n % 3 ? config.site.name : 'Loomwear',
          productType: type,
          gender: genders[n % genders.length]!,
          status: 'active' as const,
          options: [
            { name: 'Color', values: two.map((value) => ({ value })) },
            { name: 'Size', values: sizes.map((value) => ({ value })) },
          ],
        })),
      );
      await tx.insert(productVariants).values(variants);
      await tx.insert(productImages).values(
        batch.map(({ id, n }) => ({
          productId: id,
          storageKey: image.key,
          alt: `Perf product ${n}`,
          position: 0,
        })),
      );
      await tx.insert(inventoryMovements).values(
        variants
          .filter((_, i) => i % 7 === 0)
          .map((v) => ({
            variantId: v.id,
            delta: -1,
            reason: 'sale' as const,
            reference: 'perf',
          })),
      );
    });
    process.stdout.write(`\r  perf products ${start + BATCH}/${PRODUCTS}`);
  }
  console.log('\n✓ Added performance data');
}

export async function removeLarge(): Promise<void> {
  // Variants, images and movements go with their products.
  const rows = await db
    .select({ id: products.id })
    .from(products)
    .where(like(products.slug, `${PREFIX}%`));
  for (let start = 0; start < rows.length; start += BATCH) {
    await db.delete(products).where(
      inArray(
        products.id,
        rows.slice(start, start + BATCH).map((r) => r.id),
      ),
    );
  }
  if (rows.length) console.log(`✓ Removed ${rows.length} performance products`);
}
