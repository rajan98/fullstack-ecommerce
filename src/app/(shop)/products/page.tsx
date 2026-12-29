import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Breadcrumbs } from '@/components/shared/storefront/Breadcrumbs';
import { ProductGridSkeleton } from '@/components/shared/storefront/skeletons';
import { config } from '@/config';
import { ProductListing } from '@/modules/catalog/components/storefront/ProductListing';
import { listingMetadata } from '@/modules/catalog/components/storefront/seo';
import { isFiltered, parseProductFilters } from '@/modules/catalog/storefront-filters';

export async function generateMetadata({
  searchParams,
}: PageProps<'/products'>): Promise<Metadata> {
  return listingMetadata({
    title: 'All products',
    description: `Shop all products at ${config.site.name}. ${config.site.description}`,
    path: '/products',
    noindex: isFiltered(parseProductFilters(await searchParams)),
  });
}

async function Listing({ searchParams }: Pick<PageProps<'/products'>, 'searchParams'>) {
  return <ProductListing searchParams={await searchParams} basePath="/products" />;
}

export default function ProductsPage({ searchParams }: PageProps<'/products'>) {
  return (
    <>
      <Breadcrumbs items={[{ name: 'All products', href: '/products' }]} />
      <h1 className="text-3xl font-bold">All products</h1>
      <Suspense fallback={<ProductGridSkeleton />}>
        <Listing searchParams={searchParams} />
      </Suspense>
    </>
  );
}
