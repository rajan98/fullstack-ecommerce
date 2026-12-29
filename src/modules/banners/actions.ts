'use server';

import { randomUUID } from 'node:crypto';
import { updateTag } from 'next/cache';
import type { Role } from '@/core/types';
import { defineAction } from '@/lib/action';
import { tags } from '@/lib/cache-tags';
import { bannerImageKey } from '@/lib/storage-keys';
import { storePublicImage } from '@/lib/uploads';
import {
  bannerIdSchema,
  bannerOrderSchema,
  bannerSchema,
  bannerUpdateSchema,
  bannerUploadSchema,
} from './schemas';
import * as service from './service';

const STAFF: Role[] = ['staff', 'admin'];

const audit = (action: string) => ({ action, entityType: 'banner' });

export const uploadBannerImageAction = defineAction(
  { schema: bannerUploadSchema, auth: STAFF, feature: 'banners', audit: false },
  async (file) => storePublicImage(file, (extension) => bannerImageKey(randomUUID(), extension)),
);

export const createBannerAction = defineAction(
  { schema: bannerSchema, auth: STAFF, feature: 'banners', audit: audit('banner.create') },
  async (data) => {
    const id = await service.createBanner(data);
    updateTag(tags.banners);
    return { id };
  },
);

export const updateBannerAction = defineAction(
  { schema: bannerUpdateSchema, auth: STAFF, feature: 'banners', audit: audit('banner.update') },
  async ({ id, ...data }) => {
    await service.updateBanner(id, data);
    updateTag(tags.banners);
    return { id };
  },
);

export const deleteBannerAction = defineAction(
  { schema: bannerIdSchema, auth: STAFF, feature: 'banners', audit: audit('banner.delete') },
  async ({ id }) => {
    await service.deleteBanner(id);
    updateTag(tags.banners);
  },
);

export const reorderBannersAction = defineAction(
  { schema: bannerOrderSchema, auth: STAFF, feature: 'banners', audit: audit('banner.reorder') },
  async ({ ids }) => {
    await service.reorderBanners(ids);
    updateTag(tags.banners);
  },
);
