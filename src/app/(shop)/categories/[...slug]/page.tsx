import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Breadcrumbs } from '@/components/shared/storefront/Breadcrumbs';
import { ProductGridSkeleton } from '@/components/shared/storefront/skeletons';
import { config } from '@/config';
import { CategoryChips } from '@/modules/catalog/components/storefront/CategoryChips';
import { ProductListing } from '@/modules/catalog/components/storefront/ProductListing';
import { listingMetadata } from '@/modules/catalog/components/storefront/seo';
import { getCategoryByPath } from '@/modules/catalog/storefront-cache';
import { isFiltered, parseProductFilters } from '@/modules/catalog/storefront-filters';

type Props = PageProps<'/categories/[...slug]'>;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const category = await getCategoryByPath((await params).slug);
  if (!category) return {};
  return listingMetadata({
    title: category.seoTitle ?? category.name,
    description:
      category.seoDescription ??
      category.description ??
      `Shop ${category.name} online at ${config.site.name}.`,
    path: category.href,
    noindex: isFiltered(parseProductFilters(await searchParams)),
  });
}

async function Category({ params, searchParams }: Props) {
  const category = await getCategoryByPath((await params).slug);
  if (!category) notFound();

  return (
    <>
      <Breadcrumbs items={category.trail} />
      <h1 className="text-3xl font-bold">{category.name}</h1>
      {category.description && (
        <p className="mt-2 max-w-2xl text-muted-foreground">{category.description}</p>
      )}
      <CategoryChips categories={category.children} />
      <ProductListing
        searchParams={await searchParams}
        basePath={category.href}
        categoryIds={category.ids}
      />
    </>
  );
}

export default function CategoryPage(props: Props) {
  return (
    <Suspense fallback={<ProductGridSkeleton />}>
      <Category {...props} />
    </Suspense>
  );
}
