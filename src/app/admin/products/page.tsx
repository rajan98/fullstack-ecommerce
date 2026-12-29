import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { DataTable, type Filter } from '@/components/shared/admin/DataTable';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { StatusBadge } from '@/components/shared/admin/StatusBadge';
import { Button } from '@/components/ui/button';
import { config } from '@/config';
import { firstParam, parseListParams } from '@/lib/list-params';
import { formatMoney } from '@/lib/money';
import { humanize } from '@/lib/utils';
import { requireStaff } from '@/modules/auth/session';
import {
  ArchiveSelectedButton,
  ProductRowActions,
} from '@/modules/catalog/components/admin/ProductRowActions';
import { getCategoryTree, imageUrl, listProducts } from '@/modules/catalog/service';

export const metadata: Metadata = { title: 'Products' };

const STATUSES = ['draft', 'active', 'archived'] as const;
const STATUS_TONES = { draft: 'warning', active: 'success', archived: 'neutral' } as const;

export default function ProductsPage({ searchParams }: PageProps<'/admin/products'>) {
  return (
    <>
      <PageHeader
        title="Products"
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/admin/products/import">Import / export</Link>
            </Button>
            <Button asChild>
              <Link href="/admin/products/new">
                <Plus /> New product
              </Link>
            </Button>
          </>
        }
      />
      <Suspense fallback={<AdminSkeleton />}>
        <ProductTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const oneOf = <T extends string>(value: string | undefined, allowed: readonly T[]) =>
  allowed.find((item) => item === value);

async function ProductTable({ searchParams }: Pick<PageProps<'/admin/products'>, 'searchParams'>) {
  await requireStaff();
  const query = await searchParams;
  const params = parseListParams(query, { sorts: ['createdAt', 'name', 'price', 'stock'] });
  const tree = await getCategoryTree();
  const filters = {
    status: oneOf(firstParam(query.status), STATUSES),
    categoryId: oneOf(
      firstParam(query.categoryId),
      tree.map((c) => c.id),
    ),
    productType: oneOf(firstParam(query.productType), Object.keys(config.catalog.productTypes)),
    gender: oneOf(firstParam(query.gender), config.catalog.genders),
  };
  const data = await listProducts(params, filters);

  const filterOptions: Filter[] = [
    {
      name: 'status',
      label: 'Status',
      options: STATUSES.map((s) => ({ value: s, label: humanize(s) })),
    },
    {
      name: 'categoryId',
      label: 'Category',
      options: tree.map((c) => ({ value: c.id, label: `${'— '.repeat(c.depth)}${c.name}` })),
    },
    {
      name: 'productType',
      label: 'Type',
      options: Object.entries(config.catalog.productTypes).map(([value, t]) => ({
        value,
        label: t.label,
      })),
    },
    {
      name: 'gender',
      label: 'For',
      options: config.catalog.genders.map((g) => ({ value: g, label: humanize(g) })),
    },
  ];

  return (
    <DataTable
      basePath="/admin/products"
      data={data}
      params={params}
      rowId={(product) => product.id}
      searchPlaceholder="Search name or SKU…"
      filters={filterOptions}
      filterValues={filters}
      bulkActions={<ArchiveSelectedButton />}
      emptyMessage="No products found."
      columns={[
        {
          header: 'Product',
          sortKey: 'name',
          cell: (product) => (
            <Link href={`/admin/products/${product.id}`} className="flex items-center gap-3">
              <span className="relative size-10 shrink-0 overflow-hidden rounded bg-muted">
                {product.imageKey && (
                  <Image
                    src={imageUrl(product.imageKey)}
                    alt=""
                    fill
                    sizes="40px"
                    className="object-cover"
                  />
                )}
              </span>
              <span className="font-medium hover:underline">{product.name}</span>
            </Link>
          ),
        },
        { header: 'Category', cell: (product) => product.category },
        {
          header: 'Status',
          cell: (product) => (
            <StatusBadge tone={STATUS_TONES[product.status]}>
              {humanize(product.status)}
            </StatusBadge>
          ),
        },
        {
          header: 'Price',
          sortKey: 'price',
          cell: ({ minPrice, maxPrice }) =>
            minPrice === null
              ? '—'
              : minPrice === maxPrice
                ? formatMoney(minPrice)
                : `${formatMoney(minPrice)} – ${formatMoney(maxPrice!)}`,
        },
        {
          header: 'Stock',
          sortKey: 'stock',
          cell: (product) => `${product.stock ?? 0} in ${product.variants ?? 0}`,
        },
        {
          header: 'Actions',
          className: 'text-right',
          cell: (product) => (
            <ProductRowActions
              id={product.id}
              name={product.name}
              archived={product.status === 'archived'}
            />
          ),
        },
      ]}
    />
  );
}
