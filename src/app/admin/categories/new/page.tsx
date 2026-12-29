import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { CategoryEditor } from '@/modules/catalog/components/admin/CategoryEditor';

export const metadata: Metadata = { title: 'New category' };

export default function NewCategoryPage() {
  return (
    <>
      <PageHeader title="New category" />
      <Suspense fallback={<AdminSkeleton />}>
        <CategoryEditor />
      </Suspense>
    </>
  );
}
