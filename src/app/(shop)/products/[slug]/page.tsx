import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Breadcrumbs } from '@/components/shared/storefront/Breadcrumbs';
import { JsonLd } from '@/components/shared/storefront/JsonLd';
import { ProductGrid } from '@/components/shared/storefront/ProductGrid';
import { Rating } from '@/components/shared/storefront/Rating';
import { ProductPageSkeleton } from '@/components/shared/storefront/skeletons';
import { config } from '@/config';
import { isEnabled } from '@/config/features';
import { firstParam } from '@/lib/list-params';
import { ProductDetails } from '@/modules/catalog/components/storefront/ProductDetails';
import { ProductInfo } from '@/modules/catalog/components/storefront/ProductInfo';
import { productJsonLd } from '@/modules/catalog/components/storefront/seo';
import { getProduct, getRelatedProducts } from '@/modules/catalog/storefront-cache';
import { RecentlyViewed, TrackView } from '@/modules/recently-viewed/components/RecentlyViewed';
import { FitSummary, ReviewsSection } from '@/modules/reviews/components/storefront/ReviewsSection';
import { WishlistButton } from '@/modules/wishlist/components/WishlistButton';

type Props = PageProps<'/products/[slug]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return {};
  const title = product.seoTitle ?? product.name;
  // Always set one: an undefined description would hide the site default.
  const description =
    product.seoDescription ??
    product.shortDescription ??
    `Buy ${product.name} online at ${config.site.name}. ${config.site.description}`;
  return {
    title,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: { title, description, images: product.images.slice(0, 1).map((i) => i.url) },
  };
}

async function Product({ params, searchParams }: Props) {
  const { slug } = await params;
  const [product, related] = await Promise.all([getProduct(slug), getRelatedProducts(slug)]);
  if (!product) notFound();
  const query = await searchParams;
  const reviewsOn = isEnabled('reviews');
  const reviewed = {
    id: product.id,
    slug: product.slug,
    name: product.name,
    askFit: (config.catalog.productTypes[product.productType]?.sizes.length ?? 0) > 1,
  };

  return (
    <>
      <Breadcrumbs
        items={[...product.trail, { name: product.name, href: `/products/${product.slug}` }]}
      />
      <ProductDetails
        key={product.id}
        product={{
          options: product.options,
          variants: product.variants,
          images: product.images,
          sizeChart: product.sizeChart,
        }}
        initialColor={firstParam(query.color)}
        header={
          <>
            {product.brand && (
              <p className="text-sm text-muted-foreground uppercase">{product.brand}</p>
            )}
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-2xl font-bold md:text-3xl">{product.name}</h1>
              {isEnabled('wishlist') && (
                <WishlistButton productId={product.id} name={product.name} className="shrink-0" />
              )}
            </div>
            {reviewsOn && product.ratingCount > 0 && (
              <a href="#reviews" className="inline-block">
                <Rating value={product.ratingAvg} count={product.ratingCount} />
              </a>
            )}
          </>
        }
        sizeNote={
          reviewsOn && reviewed.askFit ? (
            <Suspense>
              <FitSummary productId={product.id} />
            </Suspense>
          ) : null
        }
      >
        <ProductInfo product={product} />
      </ProductDetails>

      {reviewsOn && (
        <Suspense>
          <ReviewsSection
            product={reviewed}
            page={Math.max(1, Math.floor(Number(firstParam(query.reviews)) || 1))}
          />
        </Suspense>
      )}
      {related.length > 0 && (
        <section aria-labelledby="related" className="py-12">
          <h2 id="related" className="mb-4 text-2xl font-semibold">
            You may also like
          </h2>
          <ProductGrid products={related} />
        </section>
      )}
      {isEnabled('recentlyViewed') && (
        <>
          <TrackView productId={product.id} />
          <RecentlyViewed key={product.id} exclude={product.id} />
        </>
      )}
      <JsonLd data={productJsonLd(product)} />
    </>
  );
}

export default function ProductPage(props: Props) {
  return (
    <Suspense fallback={<ProductPageSkeleton />}>
      <Product {...props} />
    </Suspense>
  );
}
