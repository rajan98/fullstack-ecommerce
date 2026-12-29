import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { requireFeature } from '@/config/features';
import { orNotFound } from '@/lib/db-helpers';
import { toDays } from '@/lib/schedule';
import { uuidSchema } from '@/lib/validation';
import { requireStaff } from '@/modules/auth/session';
import { BannerForm } from '@/modules/banners/components/admin/BannerForm';
import { getBanner, imageUrl } from '@/modules/banners/service';

export const metadata: Metadata = { title: 'Edit banner' };

export default function EditBannerPage({ params }: PageProps<'/admin/banners/[id]'>) {
  requireFeature('banners');
  return (
    <>
      <PageHeader title="Edit banner" />
      <Suspense fallback={<AdminSkeleton />}>
        <Editor params={params} />
      </Suspense>
    </>
  );
}

async function Editor({ params }: Pick<PageProps<'/admin/banners/[id]'>, 'params'>) {
  await requireStaff();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const banner = await getBanner(id).catch(orNotFound);
  const { startsOn, endsOn } = toDays(banner);

  return (
    <BannerForm
      key={banner.updatedAt.getTime()}
      id={banner.id}
      imageUrls={{ [banner.imageKey]: imageUrl(banner.imageKey) }}
      values={{
        title: banner.title,
        subtitle: banner.subtitle,
        imageKey: banner.imageKey,
        ctaLabel: banner.ctaLabel,
        ctaHref: banner.ctaHref,
        isActive: banner.isActive,
        startsOn,
        endsOn,
      }}
    />
  );
}
