/**
 * CSV downloads: /api/admin/export/sales-<report> and products (staff), gst-<section> (admin).
 * Query parameters match the page the link is on.
 */
import type { NextRequest } from 'next/server';
import { csvResponse } from '@/lib/csv';
import { parseDateRange } from '@/lib/date-range';
import type { Role } from '@/core/types';
import { parseGstQuery } from '@/modules/admin/gst-query';
import { GST_SECTIONS } from '@/modules/admin/gst-summary';
import { getGstReport } from '@/modules/admin/gst-reports.service';
import { reportCsv } from '@/modules/admin/report-table';
import { getSalesReport, SALES_REPORTS, type SalesReport } from '@/modules/admin/reports.service';
import { hasRole } from '@/modules/auth/roles';
import { getSession } from '@/modules/auth/session';
import { exportProductsCsv } from '@/modules/catalog/import';

type Export = { roles: Role[]; build: () => Promise<{ filename: string; csv: string }> };

function findExport(name: string, query: Record<string, string>): Export | null {
  if (name === 'products') {
    return {
      roles: ['staff', 'admin'],
      build: async () => ({ filename: 'products.csv', csv: await exportProductsCsv() }),
    };
  }
  const sales = (Object.keys(SALES_REPORTS) as SalesReport[]).find((r) => name === `sales-${r}`);
  if (sales) {
    const range = parseDateRange(query);
    return {
      roles: ['staff', 'admin'],
      build: async () => ({
        filename: `sales-${sales}-${range.fromDay}-to-${range.toDay}.csv`,
        csv: reportCsv(await getSalesReport(sales, range)),
      }),
    };
  }
  const section = GST_SECTIONS.find((s) => name === `gst-${s}`);
  if (section) {
    const { fy, month } = parseGstQuery(query);
    return {
      roles: ['admin'],
      build: async () => ({
        filename: `gst-${section}-${fy}-month-${String(month).padStart(2, '0')}.csv`,
        csv: reportCsv((await getGstReport(fy, month))[section]),
      }),
    };
  }
  return null;
}

export async function GET(
  request: NextRequest,
  context: RouteContext<'/api/admin/export/[report]'>,
) {
  const { report } = await context.params;
  const found = findExport(report, Object.fromEntries(request.nextUrl.searchParams));
  if (!found) return new Response('Not found', { status: 404 });
  const session = await getSession();
  if (!session) return new Response('Please sign in', { status: 401 });
  if (!hasRole(session.user, found.roles)) return new Response('Not allowed', { status: 403 });

  const { filename, csv } = await found.build();
  return csvResponse(filename, csv);
}
