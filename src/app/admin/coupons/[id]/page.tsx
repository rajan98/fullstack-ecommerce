import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { requireFeature } from '@/config/features';
import { formatDate } from '@/lib/datetime';
import { orNotFound } from '@/lib/db-helpers';
import { formatMoney } from '@/lib/money';
import { toDays } from '@/lib/schedule';
import { uuidSchema } from '@/lib/validation';
import { requireRole } from '@/modules/auth/session';
import { getCategoryTree } from '@/modules/catalog/service';
import { CouponForm } from '@/modules/coupons/components/admin/CouponForm';
import { getCoupon, getCouponUsage } from '@/modules/coupons/service';

export const metadata: Metadata = { title: 'Edit coupon' };

export default function EditCouponPage({ params }: PageProps<'/admin/coupons/[id]'>) {
  requireFeature('coupons');
  return (
    <>
      <PageHeader title="Edit coupon" />
      <Suspense fallback={<AdminSkeleton />}>
        <Editor params={params} />
      </Suspense>
    </>
  );
}

async function Editor({ params }: Pick<PageProps<'/admin/coupons/[id]'>, 'params'>) {
  await requireRole(['admin']);
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const [coupon, usage, categories] = await Promise.all([
    getCoupon(id).catch(orNotFound),
    getCouponUsage(id),
    getCategoryTree(),
  ]);
  const { startsOn, endsOn } = toDays(coupon);

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Used {usage.uses} {usage.uses === 1 ? 'time' : 'times'} · saved buyers{' '}
        {formatMoney(usage.saved)}
      </p>
      <CouponForm
        key={coupon.updatedAt.getTime()}
        id={coupon.id}
        categories={categories}
        deletable={usage.uses === 0}
        values={{
          code: coupon.code,
          description: coupon.description,
          type: coupon.type,
          value: coupon.type === 'free_shipping' ? null : coupon.value,
          minSubtotal: coupon.minSubtotal,
          maxDiscount: coupon.maxDiscount,
          usageLimit: coupon.usageLimit,
          usageLimitPerCustomer: coupon.usageLimitPerCustomer,
          appliesTo: coupon.appliesTo,
          categoryIds: coupon.categoryIds,
          startsOn,
          endsOn,
          isActive: coupon.isActive,
        }}
      />
      {usage.recent.length > 0 && (
        <section className="max-w-3xl space-y-2 text-sm">
          <h2 className="font-semibold">Recent orders</h2>
          <ul className="divide-y rounded-lg border">
            {usage.recent.map((r) => (
              <li key={r.orderId} className="flex flex-wrap justify-between gap-2 p-3">
                <Link href={`/admin/orders/${r.orderId}`} className="underline">
                  {r.orderNumber}
                </Link>
                <span className="text-muted-foreground">
                  {r.email} · {formatDate(r.createdAt)} · {formatMoney(r.amount)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
