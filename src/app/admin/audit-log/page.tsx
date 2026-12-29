import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { DataTable } from '@/components/shared/admin/DataTable';
import { DateRangeFields } from '@/components/shared/admin/DateRangeFields';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { formatDateTime } from '@/lib/datetime';
import { dayParam, firstParam, oneOf, parseListParams } from '@/lib/list-params';
import { selectOptions } from '@/lib/utils';
import { getAuditFacets, listAuditLogs } from '@/modules/admin/audit';
import { requireRole } from '@/modules/auth/session';

export const metadata: Metadata = { title: 'Audit log' };

export default function AuditLogPage({ searchParams }: PageProps<'/admin/audit-log'>) {
  return (
    <>
      <PageHeader title="Audit log" description="Every change made in the admin panel." />
      <Suspense fallback={<AdminSkeleton />}>
        <AuditTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const options = (values: string[]) => selectOptions(values, (value) => value);

async function AuditTable({ searchParams }: Pick<PageProps<'/admin/audit-log'>, 'searchParams'>) {
  await requireRole(['admin']);
  const query = await searchParams;
  const params = parseListParams(query, { sorts: ['createdAt'], pageSize: 50 });
  const { actions, entityTypes } = await getAuditFacets();
  const filters = {
    action: oneOf(firstParam(query.action), actions),
    entityType: oneOf(firstParam(query.entityType), entityTypes),
    from: dayParam(query.from),
    to: dayParam(query.to),
  };
  const data = await listAuditLogs(params, filters);

  return (
    <DataTable
      basePath="/admin/audit-log"
      data={data}
      params={params}
      rowId={(entry) => entry.id}
      searchPlaceholder="Actor email…"
      filters={[
        { name: 'action', label: 'Action', options: options(actions) },
        { name: 'entityType', label: 'Record', options: options(entityTypes) },
      ]}
      filterValues={filters}
      toolbar={<DateRangeFields from={filters.from} to={filters.to} />}
      emptyMessage="No changes recorded."
      columns={[
        { header: 'When', sortKey: 'createdAt', cell: (e) => formatDateTime(e.createdAt) },
        {
          header: 'Who',
          cell: (e) => (
            <>
              {e.actor}
              {e.ip && <span className="block text-xs text-muted-foreground">{e.ip}</span>}
            </>
          ),
        },
        { header: 'Action', cell: (e) => <code className="text-xs">{e.action}</code> },
        {
          header: 'Record',
          cell: (e) => (
            <>
              {e.entityType}
              {e.entityId && (
                <span className="block max-w-40 truncate text-xs text-muted-foreground">
                  {e.entityId}
                </span>
              )}
            </>
          ),
        },
        {
          header: 'Details',
          cell: (e) => (
            <details className="max-w-md">
              <summary className="cursor-pointer text-muted-foreground">Show</summary>
              <pre className="mt-1 text-xs whitespace-pre-wrap">
                {JSON.stringify(e.changes, null, 2)}
              </pre>
            </details>
          ),
        },
      ]}
    />
  );
}
