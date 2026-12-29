import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { DataTable } from '@/components/shared/admin/DataTable';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { StatusBadge } from '@/components/shared/admin/StatusBadge';
import { Button } from '@/components/ui/button';
import { requireFeature } from '@/config/features';
import { formatDate } from '@/lib/datetime';
import { parseListParams } from '@/lib/list-params';
import { requireStaff } from '@/modules/auth/session';
import { listPages } from '@/modules/cms/service';

export const metadata: Metadata = { title: 'Pages' };

export default function PagesPage({ searchParams }: PageProps<'/admin/pages'>) {
  requireFeature('cmsPages');
  return (
    <>
      <PageHeader
        title="Pages"
        actions={
          <Button asChild>
            <Link href="/admin/pages/new">New page</Link>
          </Button>
        }
      />
      <Suspense fallback={<AdminSkeleton />}>
        <PageTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function PageTable({ searchParams }: Pick<PageProps<'/admin/pages'>, 'searchParams'>) {
  await requireStaff();
  const params = parseListParams(await searchParams, {
    sorts: ['title', 'updatedAt'],
    defaultDir: 'asc',
  });
  const data = await listPages(params);

  return (
    <DataTable
      basePath="/admin/pages"
      data={data}
      params={params}
      rowId={(p) => p.id}
      searchPlaceholder="Title or slug…"
      emptyMessage="No pages yet. Run pnpm db:seed for policy templates."
      columns={[
        {
          header: 'Title',
          sortKey: 'title',
          cell: (p) => (
            <Link href={`/admin/pages/${p.id}`} className="font-medium hover:underline">
              {p.title}
            </Link>
          ),
        },
        {
          header: 'Address',
          cell: (p) =>
            p.isPublished ? (
              <Link href={`/pages/${p.slug}`} className="underline">
                /pages/{p.slug}
              </Link>
            ) : (
              `/pages/${p.slug}`
            ),
        },
        {
          header: 'Status',
          cell: (p) => (
            <StatusBadge tone={p.isPublished ? 'success' : 'neutral'}>
              {p.isPublished ? 'Published' : 'Draft'}
            </StatusBadge>
          ),
        },
        { header: 'Footer', cell: (p) => (p.showInFooter ? 'Yes' : '—') },
        { header: 'Updated', sortKey: 'updatedAt', cell: (p) => formatDate(p.updatedAt) },
      ]}
    />
  );
}
