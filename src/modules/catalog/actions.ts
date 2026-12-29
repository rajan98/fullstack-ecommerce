'use server';

/** Admin catalog mutations (staff and admin). */
import { randomUUID } from 'node:crypto';
import { updateTag } from 'next/cache';
import { z } from 'zod';
import { getStorage } from '@/adapters/storage';
import type { Role } from '@/core/types';
import { defineAction } from '@/lib/action';
import { tags } from '@/lib/cache-tags';
import { processImageUpload } from '@/lib/images';
import { categoryImageKey, productImageKey, sizeChartImageKey } from '@/lib/storage-keys';
import { uuidSchema } from '@/lib/validation';
import {
  adjustStockSchema,
  categoryInputSchema,
  categoryUpdateSchema,
  idSchema,
  idsSchema,
  productInputSchema,
  productUpdateSchema,
  sizeChartInputSchema,
  sizeChartUpdateSchema,
  uploadImageSchema,
} from './schemas';
import * as service from './service';

const STAFF: Role[] = ['staff', 'admin'];

/** Expire storefront caches; updateTag also refreshes the current admin page. */
const expire = (...extra: string[]) => [tags.catalog, ...extra].forEach((tag) => updateTag(tag));

const IMAGE_KEYS = {
  products: productImageKey,
  categories: categoryImageKey,
  'size-charts': sizeChartImageKey,
};

export const uploadImageAction = defineAction(
  { schema: uploadImageSchema, auth: STAFF },
  async ({ file, folder }) => {
    const image = await processImageUpload(file);
    const key = IMAGE_KEYS[folder](randomUUID(), image.extension);
    await getStorage().upload({
      key,
      body: image.body,
      contentType: image.contentType,
      visibility: 'public',
      cacheControl: '31536000',
    });
    return { key, url: getStorage().getPublicUrl(key) };
  },
);

// Categories
export const createCategoryAction = defineAction(
  { schema: categoryInputSchema, auth: STAFF },
  async (input) => {
    const id = await service.createCategory(input);
    expire(tags.category(id));
    return { id };
  },
);

export const updateCategoryAction = defineAction(
  { schema: categoryUpdateSchema, auth: STAFF },
  async ({ id, ...input }) => {
    await service.updateCategory(id, input);
    expire(tags.category(id));
    return { id };
  },
);

export const deleteCategoryAction = defineAction(
  { schema: idSchema, auth: STAFF },
  async ({ id }) => {
    await service.deleteCategory(id);
    expire(tags.category(id));
  },
);

export const reorderCategoriesAction = defineAction(
  { schema: z.object({ ids: z.array(uuidSchema).min(1).max(200) }), auth: STAFF },
  async ({ ids }) => {
    await service.reorderCategories(ids);
    expire();
  },
);

// Size charts
export const createSizeChartAction = defineAction(
  { schema: sizeChartInputSchema, auth: STAFF },
  async (input) => {
    const id = await service.createSizeChart(input);
    expire(tags.sizeChart(id));
    return { id };
  },
);

export const updateSizeChartAction = defineAction(
  { schema: sizeChartUpdateSchema, auth: STAFF },
  async ({ id, ...input }) => {
    await service.updateSizeChart(id, input);
    expire(tags.sizeChart(id));
    return { id };
  },
);

export const deleteSizeChartAction = defineAction(
  { schema: idSchema, auth: STAFF },
  async ({ id }) => {
    await service.deleteSizeChart(id);
    expire(tags.sizeChart(id));
  },
);

// Products
export const createProductAction = defineAction(
  { schema: productInputSchema, auth: STAFF },
  async (input, { user }) => {
    const id = await service.createProduct(input, user!.id);
    expire(tags.product(id), tags.category(input.categoryId));
    return { id };
  },
);

export const updateProductAction = defineAction(
  { schema: productUpdateSchema, auth: STAFF },
  async ({ id, version, ...input }, { user }) => {
    await service.updateProduct(id, version, input, user!.id);
    expire(tags.product(id), tags.category(input.categoryId));
    return { id };
  },
);

export const archiveProductsAction = defineAction(
  { schema: idsSchema, auth: STAFF },
  async ({ ids }) => {
    await service.archiveProducts(ids);
    expire(...ids.map(tags.product));
  },
);

export const deleteProductAction = defineAction(
  { schema: idSchema, auth: STAFF },
  async ({ id }) => {
    await service.deleteProduct(id);
    expire(tags.product(id));
  },
);

export const duplicateProductAction = defineAction(
  { schema: idSchema, auth: STAFF },
  async ({ id }) => {
    const copyId = await service.duplicateProduct(id);
    expire(tags.product(copyId));
    return { id: copyId };
  },
);

// Inventory
export const adjustStockAction = defineAction(
  { schema: adjustStockSchema, auth: STAFF },
  async (input, { user }) => {
    const stock = await service.adjustStock(input, user!.id);
    expire();
    return { stock };
  },
);
