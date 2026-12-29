/** Home page banners. */
import 'server-only';
import { asc, eq, max } from 'drizzle-orm';
import { getStorage } from '@/adapters/storage';
import { NotFoundError } from '@/core/errors';
import { db } from '@/db/client';
import { banners } from '@/db/schema';
import { logger } from '@/lib/logger';
import { toSchedule } from '@/lib/schedule';
import type { BannerData } from './schemas';

export type Banner = typeof banners.$inferSelect;

export const imageUrl = (key: string) => getStorage().getPublicUrl(key);

export async function listBanners(): Promise<Banner[]> {
  return db.select().from(banners).orderBy(asc(banners.position), asc(banners.createdAt));
}

/** Banners that are switched on, in order; the page filters them by date. */
export async function listActiveBanners() {
  const rows = await db
    .select()
    .from(banners)
    .where(eq(banners.isActive, true))
    .orderBy(asc(banners.position), asc(banners.createdAt));
  return rows.map(({ imageKey, ...banner }) => ({ ...banner, imageUrl: imageUrl(imageKey) }));
}

export async function getBanner(id: string): Promise<Banner> {
  const [banner] = await db.select().from(banners).where(eq(banners.id, id));
  if (!banner) throw new NotFoundError('Banner not found');
  return banner;
}

const row = ({ startsOn, endsOn, ...data }: BannerData) => ({
  ...data,
  ...toSchedule({ startsOn, endsOn }),
});

export async function createBanner(data: BannerData): Promise<string> {
  const [last] = await db.select({ position: max(banners.position) }).from(banners);
  const [created] = await db
    .insert(banners)
    .values({ ...row(data), position: (last!.position ?? -1) + 1 })
    .returning({ id: banners.id });
  return created!.id;
}

/** A replaced image is removed from storage; a failure there only leaves an unused file. */
async function removeImage(key: string) {
  await getStorage()
    .delete(key, 'public')
    .catch((error: unknown) => logger.warn('Could not delete a banner image', { key, error }));
}

export async function updateBanner(id: string, data: BannerData) {
  const current = await getBanner(id);
  await db.update(banners).set(row(data)).where(eq(banners.id, id));
  if (current.imageKey !== data.imageKey) await removeImage(current.imageKey);
}

export async function deleteBanner(id: string) {
  const current = await getBanner(id);
  await db.delete(banners).where(eq(banners.id, id));
  await removeImage(current.imageKey);
}

/** Save the order shown on the home page. */
export async function reorderBanners(ids: string[]) {
  await db.transaction(async (tx) => {
    for (const [position, id] of ids.entries()) {
      await tx.update(banners).set({ position }).where(eq(banners.id, id));
    }
  });
}
