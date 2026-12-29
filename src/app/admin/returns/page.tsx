import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { DataTable } from '@/components/shared/admin/DataTable';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { StatusBadge } from '@/components/shared/admin/StatusBadge';
import { requireFeature } from '@/config/features';
import { formatDate } from '@/lib/datetime';
import { firstParam, parseListParams } from '@/lib/list-params';
import { humanize } from '@/lib/utils';
import { requireStaff } from '@/modules/auth/session';
import { RETURN_TONES } from '@/modules/returns/labels';
import { listReturns } from '@/modules/returns/service';
import { RETURN_STATUSES, RETURN_TYPES } from '@/modules/returns/state';

export const metadata: Metadata = { title: 'Returns' };

export default function ReturnsPage({ searchParams }: PageProps<'/admin/returns'>) {
  requireFeature('returns');
  return (
    <>
      <PageHeader title="Returns and exchanges" />
      <Suspense fallback={<AdminSkeleton />}>
        <ReturnTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ReturnTable({ searchParams }: Pick<PageProps<'/admin/returns'>, 'searchParams'>) {
  await requireStaff();
  const query = await searchParams;
  const params = parseListParams(query, { sorts: ['createdAt'] });
  const filters = {
    status: RETURN_STATUSES.find((s) => s === firstParam(query.status)),
    type: RETURN_TYPES.find((t) => t === firstParam(query.type)),
  };
  const data = await listReturns(params, filters);

  return (
    <DataTable
      basePath="/admin/returns"
      data={data}
      params={params}
      rowId={(r) => r.id}
      searchPlaceholder="Order number…"
      filters={[
        {
          name: 'status',
          label: 'Status',
          options: RETURN_STATUSES.map((value) => ({ value, label: humanize(value) })),
        },
        {
          name: 'type',
          label: 'Type',
          options: RETURN_TYPES.map((value) => ({ value, label: humanize(value) })),
        },
      ]}
      filterValues={filters}
      emptyMessage="No requests."
      columns={[
        {
          header: 'Order',
          cell: (r) => (
            <Link href={`/admin/returns/${r.id}`} className="font-medium hover:underline">
              {r.orderNumber}
            </Link>
          ),
        },
        { header: 'Requested', sortKey: 'createdAt', cell: (r) => formatDate(r.createdAt) },
        { header: 'Customer', cell: (r) => r.email },
        { header: 'Type', cell: (r) => humanize(r.type) },
        { header: 'Reason', cell: (r) => r.reason },
        {
          header: 'Status',
          cell: (r) => (
            <StatusBadge tone={RETURN_TONES[r.status]}>{humanize(r.status)}</StatusBadge>
          ),
        },
      ]}
    />
  );
}
