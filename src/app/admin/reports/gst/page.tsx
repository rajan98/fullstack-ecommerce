import type { Metadata } from 'next';
import Form from 'next/form';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { Button } from '@/components/ui/button';
import { config } from '@/config';
import { formatMonth } from '@/lib/datetime';
import { ReportView } from '@/modules/admin/components/ReportView';
import { gstPeriod, GST_SECTIONS, recentFinancialYears } from '@/modules/admin/gst-summary';
import { getGstReport } from '@/modules/admin/gst-reports.service';
import { parseGstQuery } from '@/modules/admin/gst-query';
import { requireRole } from '@/modules/auth/session';

export const metadata: Metadata = { title: 'GST reports' };

export default function GstReportsPage({ searchParams }: PageProps<'/admin/reports/gst'>) {
  return (
    <>
      <PageHeader
        title="GST reports"
        description="From the invoices and credit notes issued in a month, for your accountant (GSTR-1 / 3B)."
      />
      <Suspense fallback={<AdminSkeleton />}>
        <GstReport searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const SELECT = 'h-9 rounded-md border bg-background px-2 text-sm';

async function GstReport({ searchParams }: Pick<PageProps<'/admin/reports/gst'>, 'searchParams'>) {
  await requireRole(['admin']);
  const { fy, month } = parseGstQuery(await searchParams);
  const report = await getGstReport(fy, month);
  const query = new URLSearchParams({ fy, month: String(month) });
  // April to March, as the financial year runs.
  const months = Array.from({ length: 12 }, (_, i) => ((i + 3) % 12) + 1);

  return (
    <>
      {!config.tax.gst.gstin && (
        <p className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
          No GSTIN is set in <code>site.config.ts</code>, so orders are billed without GST.
        </p>
      )}
      <Form action="/admin/reports/gst" className="flex flex-wrap items-center gap-2" replace>
        <select
          key={`fy-${fy}`}
          name="fy"
          defaultValue={fy}
          aria-label="Financial year"
          className={SELECT}
        >
          {recentFinancialYears().map((year) => (
            <option key={year} value={year}>
              FY {year}
            </option>
          ))}
        </select>
        <select
          key={`month-${month}`}
          name="month"
          defaultValue={month}
          aria-label="Month"
          className={SELECT}
        >
          {months.map((m) => (
            <option key={m} value={m}>
              {formatMonth(gstPeriod(fy, m).from)}
            </option>
          ))}
        </select>
        <Button type="submit" variant="outline">
          Show
        </Button>
      </Form>
      {GST_SECTIONS.map((section) => (
        <ReportView
          key={section}
          table={report[section]}
          csvHref={`/api/admin/export/gst-${section}?${query}`}
        />
      ))}
    </>
  );
}
