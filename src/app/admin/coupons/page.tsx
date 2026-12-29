import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { DataTable } from '@/components/shared/admin/DataTable';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { StatusBadge, type StatusTone } from '@/components/shared/admin/StatusBadge';
import { Button } from '@/components/ui/button';
import { requireFeature } from '@/config/features';
import { parseListParams } from '@/lib/list-params';
import { formatMoney } from '@/lib/money';
import { describeSchedule, scheduleStatus } from '@/lib/schedule';
import { requireRole } from '@/modules/auth/session';
import { listCoupons, type Coupon } from '@/modules/coupons/service';

export const metadata: Metadata = { title: 'Coupons' };

export default function CouponsPage({ searchParams }: PageProps<'/admin/coupons'>) {
  requireFeature('coupons');
  return (
    <>
      <PageHeader
        title="Coupons"
        actions={
          <Button asChild>
            <Link href="/admin/coupons/new">New coupon</Link>
          </Button>
        }
      />
      <Suspense fallback={<AdminSkeleton />}>
        <CouponTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function discountText(coupon: Coupon) {
  if (coupon.type === 'free_shipping') return 'Free shipping';
  return coupon.type === 'percent' ? `${coupon.value}% off` : `${formatMoney(coupon.value)} off`;
}

function status(coupon: Coupon): { label: string; tone: StatusTone } {
  if (coupon.isActive && coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return { label: 'Used up', tone: 'neutral' };
  }
  return scheduleStatus(coupon);
}

async function CouponTable({ searchParams }: Pick<PageProps<'/admin/coupons'>, 'searchParams'>) {
  await requireRole(['admin']);
  const params = parseListParams(await searchParams, {
    sorts: ['createdAt', 'code', 'usedCount'],
  });
  const data = await listCoupons(params);

  return (
    <DataTable
      basePath="/admin/coupons"
      data={data}
      params={params}
      rowId={(c) => c.id}
      searchPlaceholder="Code…"
      emptyMessage="No coupons yet."
      columns={[
        {
          header: 'Code',
          sortKey: 'code',
          cell: (c) => (
            <Link href={`/admin/coupons/${c.id}`} className="font-mono font-medium hover:underline">
              {c.code}
            </Link>
          ),
        },
        { header: 'Discount', cell: discountText },
        {
          header: 'Uses',
          sortKey: 'usedCount',
          cell: (c) => (c.usageLimit === null ? c.usedCount : `${c.usedCount} of ${c.usageLimit}`),
        },
        { header: 'Valid', cell: describeSchedule },
        {
          header: 'Status',
          cell: (c) => {
            const { label, tone } = status(c);
            return <StatusBadge tone={tone}>{label}</StatusBadge>;
          },
        },
      ]}
    />
  );
}
