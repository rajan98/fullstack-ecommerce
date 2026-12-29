import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { DateRangePicker } from '@/components/shared/admin/DateRangePicker';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { Button } from '@/components/ui/button';
import { parseDateRange } from '@/lib/date-range';
import { firstParam, oneOf } from '@/lib/list-params';
import { cn } from '@/lib/utils';
import { ReportView } from '@/modules/admin/components/ReportView';
import { getSalesReport, SALES_REPORTS, type SalesReport } from '@/modules/admin/reports.service';
import { hasRole } from '@/modules/auth/roles';
import { requireStaff } from '@/modules/auth/session';

export const metadata: Metadata = { title: 'Sales reports' };

export default function ReportsPage({ searchParams }: PageProps<'/admin/reports'>) {
  return (
    <>
      <PageHeader
        title="Sales reports"
        description="Money collected (paid online or delivered cash on delivery) for orders placed in the range, after refunds."
      />
      <Suspense fallback={<AdminSkeleton />}>
        <Report searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Report({ searchParams }: Pick<PageProps<'/admin/reports'>, 'searchParams'>) {
  const user = await requireStaff();
  const query = await searchParams;
  const range = parseDateRange(query);
  const report =
    oneOf(firstParam(query.report), Object.keys(SALES_REPORTS) as SalesReport[]) ?? 'day';
  const table = await getSalesReport(report, range);
  const rangeQuery = { range: range.preset, from: range.fromDay, to: range.toDay };

  return (
    <>
      <nav aria-label="Report" className="flex flex-wrap gap-1 border-b">
        {(Object.keys(SALES_REPORTS) as SalesReport[]).map((key) => (
          <Link
            key={key}
            href={`/admin/reports?${new URLSearchParams({ report: key, ...rangeQuery })}`}
            aria-current={key === report ? 'page' : undefined}
            className={cn(
              'border-b-2 border-transparent px-3 py-2 text-sm hover:text-foreground',
              key === report ? 'border-primary font-medium' : 'text-muted-foreground',
            )}
          >
            {SALES_REPORTS[key]}
          </Link>
        ))}
        {hasRole(user, ['admin']) && (
          <Button asChild variant="link" size="sm" className="ml-auto">
            <Link href="/admin/reports/gst">GST reports</Link>
          </Button>
        )}
      </nav>
      <DateRangePicker basePath="/admin/reports" range={range} keep={{ report }} />
      <ReportView
        table={table}
        csvHref={`/api/admin/export/sales-${report}?${new URLSearchParams(rangeQuery)}`}
      />
    </>
  );
}
