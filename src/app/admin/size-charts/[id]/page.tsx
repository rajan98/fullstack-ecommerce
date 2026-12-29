import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { orNotFound } from '@/lib/db-helpers';
import { uuidSchema } from '@/lib/validation';
import { requireStaff } from '@/modules/auth/session';
import { SizeChartForm } from '@/modules/catalog/components/admin/SizeChartForm';
import { getSizeChart, imageUrl } from '@/modules/catalog/service';

export const metadata: Metadata = { title: 'Edit size chart' };

async function Editor({ params }: Pick<PageProps<'/admin/size-charts/[id]'>, 'params'>) {
  await requireStaff();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const chart = await getSizeChart(id).catch(orNotFound);

  return (
    <SizeChartForm
      key={id}
      id={id}
      values={{
        name: chart.name,
        productType: chart.productType,
        unit: chart.unit,
        columns: chart.columns,
        rows: chart.rows,
        imageKey: chart.imageKey ?? '',
        notes: chart.notes ?? '',
      }}
      imageUrls={chart.imageKey ? { [chart.imageKey]: imageUrl(chart.imageKey) } : undefined}
    />
  );
}

export default function EditSizeChartPage({ params }: PageProps<'/admin/size-charts/[id]'>) {
  return (
    <>
      <PageHeader title="Edit size chart" />
      <Suspense fallback={<AdminSkeleton />}>
        <Editor params={params} />
      </Suspense>
    </>
  );
}
