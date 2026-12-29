/** Seed the demo catalog. Idempotent: existing categories, charts and products are left alone. */
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { getStorage } from '@/adapters/storage';
import { config } from '@/config';
import { db } from '@/db/client';
import {
  categories,
  inventoryMovements,
  productImages,
  products,
  productVariants,
  sizeCharts,
} from '@/db/schema';
import { readableTextColor } from '@/lib/color';
import { productImageKey } from '@/lib/storage-keys';
import { slugify } from '@/lib/utils';
import { categoryTree, seedProducts, sizeChartData, type SeedProduct } from './seed-data';
import { seedPages } from './seed-pages';

const escapeXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** A flat color card with the product name, so no third-party photos are needed. */
function placeholderImage(name: string, color: string, swatch: string): Promise<Buffer> {
  const text = readableTextColor(swatch);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1500">
    <rect width="1200" height="1500" fill="${swatch}"/>
    <rect x="60" y="60" width="1080" height="1380" fill="none" stroke="${text}" stroke-opacity="0.25" stroke-width="4"/>
    <g font-family="Arial, sans-serif" fill="${text}" text-anchor="middle">
      <text x="600" y="740" font-size="64" font-weight="700">${escapeXml(name)}</text>
      <text x="600" y="830" font-size="44" opacity="0.8">${escapeXml(color)}</text>
    </g>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 80 }).toBuffer();
}

async function seedCategories(): Promise<Map<string, string>> {
  const ids = new Map<string, string>();

  async function upsert(
    name: string,
    slug: string,
    position: number,
    productType: string,
    parentId?: string,
  ) {
    await db
      .insert(categories)
      .values({ name, slug, position, parentId, productType })
      .onConflictDoNothing({ target: categories.slug });
    const [row] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, slug));
    ids.set(slug, row!.id);
    return row!.id;
  }

  for (const [position, root] of categoryTree.entries()) {
    const parentId = await upsert(root.name, root.slug, position, root.productType);
    for (const [childPosition, child] of root.children.entries()) {
      const slug = `${root.slug}-${slugify(child)}`;
      await upsert(child, slug, childPosition, root.productType, parentId);
    }
  }
  return ids;
}

async function seedSizeCharts(): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const chart of sizeChartData) {
    const [existing] = await db
      .select({ id: sizeCharts.id })
      .from(sizeCharts)
      .where(eq(sizeCharts.name, chart.name));
    const row =
      existing ?? (await db.insert(sizeCharts).values(chart).returning({ id: sizeCharts.id }))[0]!;
    ids.set(chart.name, row.id);
  }
  return ids;
}

/** A few sizes of the product type, taken from site.config.ts. */
function sizesFor({ type, gender }: SeedProduct): string[] {
  const all = config.catalog.productTypes[type]?.sizes ?? ['Free Size'];
  if (type === 'accessories') return all;
  if (gender === 'kids') return all.slice(0, 4);
  return all.slice(1, 6);
}

async function seedProduct(
  product: SeedProduct,
  categoryIds: Map<string, string>,
  chartIds: Map<string, string>,
  index: number,
): Promise<boolean> {
  const slug = slugify(product.name);
  const [existing] = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.slug, slug));
  if (existing) return false;

  const productId = randomUUID();
  const sizes = sizesFor(product);
  const swatches = config.catalog.colorSwatches;

  const images = await Promise.all(
    product.colors.map(async (color, position) => {
      const key = productImageKey(productId);
      await getStorage().upload({
        key,
        body: await placeholderImage(product.name, color, swatches[color] ?? '#888888'),
        contentType: 'image/webp',
        visibility: 'public',
        cacheControl: '31536000',
      });
      return { productId, color, storageKey: key, alt: `${product.name} in ${color}`, position };
    }),
  );

  const variants = product.colors.flatMap((color, colorIndex) =>
    sizes.map((size, sizeIndex) => {
      const position = colorIndex * sizes.length + sizeIndex;
      // Deterministic stock with a few sold-out sizes for UI testing.
      const seed = index * 7 + position * 3;
      return {
        id: randomUUID(),
        productId,
        sku: `${slug}-${slugify(color)}-${slugify(size)}`.toUpperCase(),
        title: `${color} / ${size}`,
        optionValues: { Color: color, Size: size },
        price: product.price,
        compareAtPrice: product.mrp,
        stock: seed % 11 === 0 ? 0 : (seed % 20) + 3,
        weightGrams: product.type === 'footwear' ? 900 : 350,
        isDefault: position === 0,
        position,
      };
    }),
  );

  await db.transaction(async (tx) => {
    await tx.insert(products).values({
      id: productId,
      name: product.name,
      slug,
      shortDescription: `${product.name} — ${product.attributes.material ?? product.attributes.upperMaterial}.`,
      description: `**${product.name}** made from ${(product.attributes.material ?? product.attributes.upperMaterial ?? '').toLowerCase()}. Designed for everyday comfort.`,
      categoryId: categoryIds.get(product.category)!,
      brand: config.site.name,
      productType: product.type,
      gender: product.gender,
      attributes: product.attributes,
      hsnCode: product.hsn,
      sizeChartId: product.sizeChart ? chartIds.get(product.sizeChart) : null,
      countryOfOrigin: config.legal.defaultCountryOfOrigin,
      tags: [product.gender, product.type],
      status: 'active',
      isFeatured: index % 5 === 0,
      options: [
        { name: 'Color', values: product.colors.map((c) => ({ value: c, swatch: swatches[c] })) },
        { name: 'Size', values: sizes.map((s) => ({ value: s })) },
      ],
    });
    await tx.insert(productVariants).values(variants);
    await tx.insert(productImages).values(images);
    const stocked = variants.filter((v) => v.stock > 0);
    await tx
      .insert(inventoryMovements)
      .values(
        stocked.map((v) => ({ variantId: v.id, delta: v.stock, reason: 'initial' as const })),
      );
  });
  return true;
}

export async function seed(): Promise<void> {
  await getStorage().ensureBuckets();
  const categoryIds = await seedCategories();
  const chartIds = await seedSizeCharts();

  let created = 0;
  // Small batches keep image uploads quick without flooding the storage API.
  for (let start = 0; start < seedProducts.length; start += 4) {
    const results = await Promise.all(
      seedProducts
        .slice(start, start + 4)
        .map((p, i) => seedProduct(p, categoryIds, chartIds, start + i)),
    );
    created += results.filter(Boolean).length;
    process.stdout.write(
      `\r  products ${Math.min(start + 4, seedProducts.length)}/${seedProducts.length}`,
    );
  }
  console.log(
    `\n✓ Seeded ${categoryIds.size} categories, ${chartIds.size} size charts, ${created} new products`,
  );
  console.log(`✓ Added ${await seedPages()} page templates`);
}
