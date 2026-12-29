import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { requireStaff } from '@/modules/auth/session';
import { SizeChartForm } from '@/modules/catalog/components/admin/SizeChartForm';

export const metadata: Metadata = { title: 'New size chart' };

async function Form() {
  await requireStaff();
  return <SizeChartForm />;
}

export default function NewSizeChartPage() {
  return (
    <>
      <PageHeader title="New size chart" />
      <Suspense fallback={<AdminSkeleton />}>
        <Form />
      </Suspense>
    </>
  );
}
