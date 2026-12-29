import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { requireFeature } from '@/config/features';
import { requireRole } from '@/modules/auth/session';
import { getCategoryTree } from '@/modules/catalog/service';
import { CouponForm } from '@/modules/coupons/components/admin/CouponForm';

export const metadata: Metadata = { title: 'New coupon' };

export default function NewCouponPage() {
  requireFeature('coupons');
  return (
    <>
      <PageHeader title="New coupon" />
      <Suspense fallback={<AdminSkeleton />}>
        <Editor />
      </Suspense>
    </>
  );
}

async function Editor() {
  await requireRole(['admin']);
  return <CouponForm categories={await getCategoryTree()} />;
}
