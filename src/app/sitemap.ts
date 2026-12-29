/** sitemap.xml: home, listings, categories and active products. */
import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import { absoluteUrl } from '@/lib/utils';
import { getSitemapEntries } from '@/modules/catalog/storefront-cache';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // the build has no database
  const { products, categories } = await getSitemapEntries();
  return [
    { url: absoluteUrl('/') },
    { url: absoluteUrl('/products') },
    ...categories.map((href) => ({ url: absoluteUrl(href) })),
    ...products.map((product) => ({
      url: absoluteUrl(`/products/${product.slug}`),
      lastModified: product.updatedAt,
    })),
  ];
}
