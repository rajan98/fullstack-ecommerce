import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { KpiCard } from '@/components/shared/admin/KpiCard';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { requireStaff } from '@/modules/auth/session';
import { getCatalogStats } from '@/modules/catalog/service';

export const metadata: Metadata = { title: 'Dashboard' };

export default function AdminDashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" />
      <Suspense fallback={<AdminSkeleton />}>
        <CatalogKpis />
      </Suspense>
    </>
  );
}

async function CatalogKpis() {
  await requireStaff();
  const stats = await getCatalogStats();
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <KpiCard label="Products" value={stats.products} href="/admin/products" />
      <KpiCard
        label="Low stock variants"
        value={stats.lowStock}
        href="/admin/inventory?stock=low"
      />
      <KpiCard
        label="Out of stock variants"
        value={stats.outOfStock}
        href="/admin/inventory?stock=out"
      />
    </div>
  );
}
