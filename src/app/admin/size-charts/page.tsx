import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { DataTable } from '@/components/shared/admin/DataTable';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { Button } from '@/components/ui/button';
import { config } from '@/config';
import { formatDate } from '@/lib/datetime';
import { parseListParams } from '@/lib/list-params';
import { requireStaff } from '@/modules/auth/session';
import { listSizeCharts } from '@/modules/catalog/service';

export const metadata: Metadata = { title: 'Size charts' };

export default function SizeChartsPage({ searchParams }: PageProps<'/admin/size-charts'>) {
  return (
    <>
      <PageHeader
        title="Size charts"
        actions={
          <Button asChild>
            <Link href="/admin/size-charts/new">
              <Plus /> New size chart
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<AdminSkeleton />}>
        <SizeChartTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function SizeChartTable({
  searchParams,
}: Pick<PageProps<'/admin/size-charts'>, 'searchParams'>) {
  await requireStaff();
  const params = parseListParams(await searchParams, {
    sorts: ['name', 'createdAt'],
    defaultDir: 'asc',
  });
  const data = await listSizeCharts(params);

  return (
    <DataTable
      basePath="/admin/size-charts"
      data={data}
      params={params}
      rowId={(chart) => chart.id}
      searchPlaceholder="Search size charts…"
      emptyMessage="No size charts yet."
      columns={[
        {
          header: 'Name',
          sortKey: 'name',
          cell: (chart) => (
            <Link href={`/admin/size-charts/${chart.id}`} className="font-medium hover:underline">
              {chart.name}
            </Link>
          ),
        },
        {
          header: 'Product type',
          cell: (chart) =>
            config.catalog.productTypes[chart.productType]?.label ?? chart.productType,
        },
        { header: 'Unit', cell: (chart) => (chart.unit === 'in' ? 'Inches' : 'cm') },
        { header: 'Sizes', cell: (chart) => chart.sizes },
        { header: 'Created', sortKey: 'createdAt', cell: (chart) => formatDate(chart.createdAt) },
      ]}
    />
  );
}
