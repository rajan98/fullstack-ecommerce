import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { requireFeature } from '@/config/features';
import { orNotFound } from '@/lib/db-helpers';
import { withoutKeys } from '@/lib/utils';
import { uuidSchema } from '@/lib/validation';
import { requireStaff } from '@/modules/auth/session';
import { PageForm } from '@/modules/cms/components/admin/PageForm';
import { getPage } from '@/modules/cms/service';

export const metadata: Metadata = { title: 'Edit page' };

export default function EditPagePage({ params }: PageProps<'/admin/pages/[id]'>) {
  requireFeature('cmsPages');
  return (
    <>
      <PageHeader title="Edit page" />
      <Suspense fallback={<AdminSkeleton />}>
        <Editor params={params} />
      </Suspense>
    </>
  );
}

async function Editor({ params }: Pick<PageProps<'/admin/pages/[id]'>, 'params'>) {
  await requireStaff();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const page = await getPage(id).catch(orNotFound);

  return (
    <PageForm
      key={page.updatedAt.getTime()}
      id={page.id}
      values={withoutKeys(page, ['id', 'createdAt', 'updatedAt'])}
    />
  );
}
