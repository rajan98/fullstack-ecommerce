import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { Settings } from '@/modules/admin/components/Settings';
import { requireRole } from '@/modules/auth/session';

export const metadata: Metadata = { title: 'Settings' };

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        title="Settings"
        description="Edit site.config.ts (and .env for credentials) and redeploy to change these."
      />
      <Suspense fallback={<AdminSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  await requireRole(['admin']);
  return <Settings />;
}
