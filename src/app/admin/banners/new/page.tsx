import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { requireFeature } from '@/config/features';
import { requireStaff } from '@/modules/auth/session';
import { BannerForm } from '@/modules/banners/components/admin/BannerForm';

export const metadata: Metadata = { title: 'New banner' };

export default function NewBannerPage() {
  requireFeature('banners');
  return (
    <>
      <PageHeader title="New banner" />
      <Suspense fallback={<AdminSkeleton />}>
        <Editor />
      </Suspense>
    </>
  );
}

async function Editor() {
  await requireStaff();
  return <BannerForm />;
}
