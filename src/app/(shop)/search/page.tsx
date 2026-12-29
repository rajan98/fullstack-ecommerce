import type { Metadata } from 'next';
import { Suspense } from 'react';
import { EmptyState } from '@/components/shared/storefront/EmptyState';
import { ProductGridSkeleton } from '@/components/shared/storefront/skeletons';
import { ProductListing } from '@/modules/catalog/components/storefront/ProductListing';
import { listingMetadata } from '@/modules/catalog/components/storefront/seo';
import { parseProductFilters } from '@/modules/catalog/storefront-filters';

type Props = PageProps<'/search'>;

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = parseProductFilters(await searchParams);
  return listingMetadata({
    title: q ? `Search: ${q}` : 'Search',
    path: '/search',
    noindex: true,
  });
}

async function Results({ searchParams }: Pick<Props, 'searchParams'>) {
  const query = await searchParams;
  const { q } = parseProductFilters(query);
  if (!q) {
    return (
      <div className="py-8">
        <EmptyState title="Search the store" description="Use the search button above." />
      </div>
    );
  }
  return (
    <>
      <h1 className="pt-6 text-3xl font-bold">Results for “{q}”</h1>
      <ProductListing searchParams={query} basePath="/search" />
    </>
  );
}

export default function SearchPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<ProductGridSkeleton />}>
      <Results searchParams={searchParams} />
    </Suspense>
  );
}
