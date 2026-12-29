import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { requireFeature } from '@/config/features';
import { requireStaff } from '@/modules/auth/session';
import { PageForm } from '@/modules/cms/components/admin/PageForm';

export const metadata: Metadata = { title: 'New page' };

export default function NewPagePage() {
  requireFeature('cmsPages');
  return (
    <>
      <PageHeader title="New page" />
      <Suspense fallback={<AdminSkeleton />}>
        <Editor />
      </Suspense>
    </>
  );
}

async function Editor() {
  await requireStaff();
  return <PageForm />;
}
