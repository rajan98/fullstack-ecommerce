import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { DataTable } from '@/components/shared/admin/DataTable';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { StatusBadge, type StatusTone } from '@/components/shared/admin/StatusBadge';
import { Button } from '@/components/ui/button';
import { requireFeature } from '@/config/features';
import { formatDate } from '@/lib/datetime';
import { firstParam, parseListParams } from '@/lib/list-params';
import { humanize } from '@/lib/utils';
import { requireRole } from '@/modules/auth/session';
import { SUBSCRIBER_STATUSES, type SubscriberStatus } from '@/modules/newsletter/labels';
import { listSubscribers } from '@/modules/newsletter/service';

export const metadata: Metadata = { title: 'Newsletter' };

const TONES: Record<SubscriberStatus, StatusTone> = {
  pending: 'warning',
  subscribed: 'success',
  unsubscribed: 'neutral',
};

export default function NewsletterPage({ searchParams }: PageProps<'/admin/newsletter'>) {
  requireFeature('newsletter');
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Subscribers searchParams={searchParams} />
    </Suspense>
  );
}

async function Subscribers({ searchParams }: Pick<PageProps<'/admin/newsletter'>, 'searchParams'>) {
  await requireRole(['admin']);
  const query = await searchParams;
  const params = parseListParams(query, { sorts: ['createdAt', 'email'] });
  const filters = { status: SUBSCRIBER_STATUSES.find((s) => s === firstParam(query.status)) };
  const data = await listSubscribers(params, filters);

  return (
    <>
      <PageHeader
        title="Newsletter"
        description="Send campaigns from your email tool using the CSV export."
        actions={
          <Button asChild variant="outline">
            {/* A download, not a page: plain anchor. */}
            <a href={`/api/admin/newsletter/export?status=${filters.status ?? 'subscribed'}`}>
              Export CSV
            </a>
          </Button>
        }
      />
      <DataTable
        basePath="/admin/newsletter"
        data={data}
        params={params}
        rowId={(s) => s.id}
        searchPlaceholder="Email…"
        filters={[
          {
            name: 'status',
            label: 'Status',
            options: SUBSCRIBER_STATUSES.map((value) => ({ value, label: humanize(value) })),
          },
        ]}
        filterValues={filters}
        emptyMessage="No subscribers yet."
        columns={[
          { header: 'Email', sortKey: 'email', cell: (s) => s.email },
          {
            header: 'Status',
            cell: (s) => <StatusBadge tone={TONES[s.status]}>{humanize(s.status)}</StatusBadge>,
          },
          { header: 'Signed up', sortKey: 'createdAt', cell: (s) => formatDate(s.createdAt) },
          { header: 'Confirmed', cell: (s) => (s.confirmedAt ? formatDate(s.confirmedAt) : '—') },
        ]}
      />
    </>
  );
}
