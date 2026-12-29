import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { ProductEditor } from '@/modules/catalog/components/admin/ProductEditor';

export const metadata: Metadata = { title: 'Edit product' };

async function Editor({ params }: Pick<PageProps<'/admin/products/[id]'>, 'params'>) {
  return <ProductEditor id={(await params).id} />;
}

export default function EditProductPage({ params }: PageProps<'/admin/products/[id]'>) {
  return (
    <>
      <PageHeader title="Edit product" />
      <Suspense fallback={<AdminSkeleton />}>
        <Editor params={params} />
      </Suspense>
    </>
  );
}
