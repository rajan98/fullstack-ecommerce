/** sitemap.xml: home, listings, categories, active products and published pages. */
import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import { isEnabled } from '@/config/features';
import { absoluteUrl } from '@/lib/utils';
import { getSitemapEntries } from '@/modules/catalog/storefront-cache';
import { listPublishedPages } from '@/modules/cms/cache';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // the build has no database
  const [{ products, categories }, pages] = await Promise.all([
    getSitemapEntries(),
    isEnabled('cmsPages') ? listPublishedPages() : [],
  ]);
  return [
    { url: absoluteUrl('/') },
    { url: absoluteUrl('/products') },
    ...(isEnabled('cmsPages') ? [{ url: absoluteUrl('/contact') }] : []),
    ...pages.map((page) => ({
      url: absoluteUrl(`/pages/${page.slug}`),
      lastModified: page.updatedAt,
    })),
    ...categories.map((href) => ({ url: absoluteUrl(href) })),
    ...products.map((product) => ({
      url: absoluteUrl(`/products/${product.slug}`),
      lastModified: product.updatedAt,
    })),
  ];
}
