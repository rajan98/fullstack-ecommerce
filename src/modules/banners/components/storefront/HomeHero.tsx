/** The home page's top: scheduled banners, or `fallback` (the config hero) when there are none. */
import { cacheLife, cacheTag } from 'next/cache';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { config } from '@/config';
import { tags } from '@/lib/cache-tags';
import { isLive } from '@/lib/schedule';
import { listActiveBanners } from '../../service';
import { HeroCarousel } from './HeroCarousel';

async function activeBanners() {
  'use cache';
  cacheTag(tags.banners);
  cacheLife('hours');
  return listActiveBanners();
}

/** Render inside Suspense: dates are checked on each request. */
export async function HomeHero({ fallback }: { fallback: ReactNode }) {
  await connection();
  const now = new Date();
  const slides = (await activeBanners())
    .filter((banner) => isLive(banner, now))
    .map(({ id, title, subtitle, imageUrl, ctaLabel, ctaHref }) => ({
      id,
      title,
      subtitle,
      imageUrl,
      ctaLabel,
      ctaHref,
    }));
  if (slides.length === 0) return fallback;
  return (
    <>
      <h1 className="sr-only">{config.site.name}</h1>
      <HeroCarousel slides={slides} />
    </>
  );
}
