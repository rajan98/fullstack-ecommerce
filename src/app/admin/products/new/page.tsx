import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { ProductEditor } from '@/modules/catalog/components/admin/ProductEditor';

export const metadata: Metadata = { title: 'New product' };

export default function NewProductPage() {
  return (
    <>
      <PageHeader title="New product" />
      <Suspense fallback={<AdminSkeleton />}>
        <ProductEditor />
      </Suspense>
    </>
  );
}
