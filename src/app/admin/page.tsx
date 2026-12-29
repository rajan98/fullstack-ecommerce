import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { DateRangePicker } from '@/components/shared/admin/DateRangePicker';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { parseDateRange } from '@/lib/date-range';
import { Dashboard } from '@/modules/admin/components/Dashboard';
import { requireStaff } from '@/modules/auth/session';

export const metadata: Metadata = { title: 'Dashboard' };

export default function AdminDashboardPage({ searchParams }: PageProps<'/admin'>) {
  return (
    <>
      <PageHeader title="Dashboard" />
      <Suspense fallback={<AdminSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: Pick<PageProps<'/admin'>, 'searchParams'>) {
  await requireStaff();
  const range = parseDateRange(await searchParams);
  return (
    <>
      <DateRangePicker basePath="/admin" range={range} />
      <Dashboard range={range} />
    </>
  );
}
