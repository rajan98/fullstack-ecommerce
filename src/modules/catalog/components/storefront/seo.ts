/** Metadata and structured data for storefront catalog pages. */
import type { Metadata } from 'next';
import { config } from '@/config';
import { isEnabled } from '@/config/features';
import { fromMinor } from '@/lib/money';
import { absoluteUrl } from '@/lib/utils';
import type { StorefrontProduct } from '../../storefront';
import { COLOR, isAvailable, SIZE, variantTitle } from '../../variants';

/** Listing pages: filtered or later pages point search engines at the plain URL. */
export function listingMetadata({
  title,
  description,
  path,
  noindex,
}: {
  title: string;
  description?: string;
  path: string;
  noindex?: boolean;
}): Metadata {
  return {
    title,
    // An undefined key would replace the site description from the root layout.
    ...(description && { description }),
    alternates: { canonical: path },
    ...(noindex && { robots: { index: false, follow: true } }),
  };
}

export function productJsonLd(product: StorefrontProduct) {
  const url = absoluteUrl(`/products/${product.slug}`);
  const imageFor = (color?: string) =>
    product.images.find((i) => !color || i.color === color) ?? product.images[0];
  const offer = (variant: StorefrontProduct['variants'][number]) => ({
    '@type': 'Offer',
    url,
    priceCurrency: config.localization.currency,
    price: fromMinor(variant.price).toFixed(2),
    availability: `https://schema.org/${isAvailable(variant.stock) ? 'InStock' : 'OutOfStock'}`,
    seller: { '@type': 'Organization', name: config.legal.businessName },
  });
  const item = (variant: StorefrontProduct['variants'][number]) => {
    const color = variant.optionValues[COLOR];
    const image = imageFor(color);
    return {
      '@type': 'Product',
      sku: variant.sku,
      name: product.options.length
        ? `${product.name} – ${variantTitle(variant.optionValues, product.options)}`
        : product.name,
      color,
      size: variant.optionValues[SIZE],
      image: image && absoluteUrl(image.url),
      offers: offer(variant),
    };
  };
  const common = {
    '@context': 'https://schema.org',
    name: product.name,
    description: product.seoDescription ?? product.shortDescription ?? product.name,
    url,
    brand: product.brand ? { '@type': 'Brand', name: product.brand } : undefined,
  };
  const rating =
    isEnabled('reviews') && product.ratingCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: product.ratingAvg,
            reviewCount: product.ratingCount,
          },
        }
      : {};

  if (product.variants.length === 1) {
    return { ...item(product.variants[0]!), ...common, ...rating };
  }
  return {
    ...common,
    ...rating,
    '@type': 'ProductGroup',
    productGroupID: product.id,
    variesBy: product.options.map((o) => `https://schema.org/${o.name.toLowerCase()}`),
    hasVariant: product.variants.map(item),
  };
}
