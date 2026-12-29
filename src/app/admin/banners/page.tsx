import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { EmptyState } from '@/components/shared/storefront/EmptyState';
import { Button } from '@/components/ui/button';
import { requireFeature } from '@/config/features';
import { describeSchedule, scheduleStatus } from '@/lib/schedule';
import { requireStaff } from '@/modules/auth/session';
import { BannerSortList } from '@/modules/banners/components/admin/BannerSortList';
import { imageUrl, listBanners } from '@/modules/banners/service';

export const metadata: Metadata = { title: 'Banners' };

export default function BannersPage() {
  requireFeature('banners');
  return (
    <>
      <PageHeader
        title="Banners"
        description="Shown at the top of the home page, in this order."
        actions={
          <Button asChild>
            <Link href="/admin/banners/new">New banner</Link>
          </Button>
        }
      />
      <Suspense fallback={<AdminSkeleton />}>
        <Banners />
      </Suspense>
    </>
  );
}

async function Banners() {
  await requireStaff();
  const banners = await listBanners();
  if (banners.length === 0) {
    return (
      <EmptyState
        title="No banners yet"
        description="Until you add one, the home page shows your store name and tagline."
      />
    );
  }
  return (
    <BannerSortList
      banners={banners.map((banner) => ({
        id: banner.id,
        title: banner.title,
        imageUrl: imageUrl(banner.imageKey),
        status: scheduleStatus(banner),
        schedule: describeSchedule(banner),
      }))}
    />
  );
}
