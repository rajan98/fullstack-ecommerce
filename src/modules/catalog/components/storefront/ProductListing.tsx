/** Filters, sorting, product grid and pagination shared by /products, categories and search. */
import Link from 'next/link';
import { Pagination } from '@/components/shared/Pagination';
import { EmptyState } from '@/components/shared/storefront/EmptyState';
import { FilterSidebar, type FilterGroup } from '@/components/shared/storefront/FilterSidebar';
import { ProductGrid } from '@/components/shared/storefront/ProductGrid';
import { SortSelect } from '@/components/shared/storefront/SortSelect';
import { Button } from '@/components/ui/button';
import { config } from '@/config';
import type { SearchParams } from '@/lib/list-params';
import { fromMinor } from '@/lib/money';
import { humanize } from '@/lib/utils';
import type { Facets } from '../../storefront';
import { getFacets, listProducts } from '../../storefront-cache';
import { parseProductFilters, type ProductSort } from '../../storefront-filters';

const SORT_LABELS: Record<ProductSort, string> = {
  relevance: 'Relevance',
  newest: 'Newest',
  price_asc: 'Price: low to high',
  price_desc: 'Price: high to low',
  discount: 'Biggest discount',
  popular: 'Popular',
};

function filterGroups(facets: Facets): FilterGroup[] {
  const options = (values: string[], label: (v: string) => string = (v) => v) =>
    values.map((value) => ({ value, label: label(value) }));
  const groups: (FilterGroup | false)[] = [
    facets.genders.length > 1 && {
      type: 'checkbox',
      name: 'gender',
      label: 'For',
      options: options(facets.genders, humanize),
    },
    facets.productTypes.length > 1 && {
      type: 'single',
      name: 'type',
      label: 'Product type',
      options: options(facets.productTypes, (t) => config.catalog.productTypes[t]?.label ?? t),
    },
    facets.sizes.length > 0 && {
      type: 'chips',
      name: 'size',
      label: 'Size',
      options: options(facets.sizes),
    },
    facets.colors.length > 0 && {
      type: 'swatches',
      name: 'color',
      label: 'Color',
      options: facets.colors.map((c) => ({ value: c.value, label: c.value, swatch: c.swatch })),
    },
    facets.brands.length > 0 && {
      type: 'checkbox',
      name: 'brand',
      label: 'Brand',
      options: options(facets.brands),
    },
    facets.price !== null &&
      facets.price.min < facets.price.max && {
        type: 'range',
        label: `Price (${config.localization.currency})`,
        min: Math.floor(fromMinor(facets.price.min)),
        max: Math.ceil(fromMinor(facets.price.max)),
      },
    facets.discounts.length > 0 && {
      type: 'single',
      name: 'discount',
      label: 'Discount',
      options: facets.discounts.map((d) => ({ value: String(d), label: `${d}% and above` })),
    },
    { type: 'toggle', name: 'stock', label: 'Availability', option: 'In stock only' },
  ];
  return groups.filter((g): g is FilterGroup => g !== false);
}

type Props = {
  searchParams: SearchParams;
  basePath: string;
  categoryIds?: string[];
};

export async function ProductListing({ searchParams, basePath, categoryIds }: Props) {
  const filters = parseProductFilters(searchParams);
  const [page, facets] = await Promise.all([
    listProducts(filters, categoryIds),
    getFacets({ categoryIds, q: filters.q }),
  ]);
  const sorts = (Object.keys(SORT_LABELS) as ProductSort[]).filter(
    (sort) => sort !== 'relevance' || filters.q,
  );

  const pageHref = (number: number) => {
    const query = new URLSearchParams(
      Object.entries(searchParams).flatMap(([key, value]) =>
        [value ?? []].flat().map((v) => [key, v] as [string, string]),
      ),
    );
    query.set('page', String(number));
    return `${basePath}?${query}`;
  };

  return (
    <div className="flex flex-col gap-4 py-4 lg:flex-row lg:gap-8">
      <FilterSidebar groups={filterGroups(facets)} />
      <div className="min-w-0 flex-1 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            {page.total} {page.total === 1 ? 'product' : 'products'}
          </p>
          <SortSelect
            value={filters.sort}
            options={sorts.map((value) => ({ value, label: SORT_LABELS[value] }))}
          />
        </div>
        <h2 className="sr-only">Products</h2>
        {page.items.length > 0 ? (
          <ProductGrid products={page.items} eager={2} />
        ) : (
          <EmptyState
            title="No products found"
            description="Try removing some filters or searching for something else."
            action={
              <Button asChild variant="outline">
                <Link
                  href={filters.q ? `${basePath}?q=${encodeURIComponent(filters.q)}` : basePath}
                >
                  Clear filters
                </Link>
              </Button>
            }
          />
        )}
        {page.total > page.pageSize && (
          <Pagination
            page={page.page}
            pageSize={page.pageSize}
            total={page.total}
            href={pageHref}
          />
        )}
      </div>
    </div>
  );
}
