import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { CategoryEditor } from '@/modules/catalog/components/admin/CategoryEditor';

export const metadata: Metadata = { title: 'Edit category' };

async function Editor({ params }: Pick<PageProps<'/admin/categories/[id]'>, 'params'>) {
  return <CategoryEditor id={(await params).id} />;
}

export default function EditCategoryPage({ params }: PageProps<'/admin/categories/[id]'>) {
  return (
    <>
      <PageHeader title="Edit category" />
      <Suspense fallback={<AdminSkeleton />}>
        <Editor params={params} />
      </Suspense>
    </>
  );
}
