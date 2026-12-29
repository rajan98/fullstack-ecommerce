'use server';

/** Admin catalog mutations (staff and admin). */
import { randomUUID } from 'node:crypto';
import { updateTag } from 'next/cache';
import { z } from 'zod';
import type { Role } from '@/core/types';
import { defineAction } from '@/lib/action';
import { tags } from '@/lib/cache-tags';
import { storePublicImage } from '@/lib/uploads';
import { categoryImageKey, productImageKey, sizeChartImageKey } from '@/lib/storage-keys';
import { uuidSchema } from '@/lib/validation';
import {
  adjustStockSchema,
  categoryInputSchema,
  categoryUpdateSchema,
  idSchema,
  idsSchema,
  importSchema,
  productInputSchema,
  productUpdateSchema,
  sizeChartInputSchema,
  sizeChartUpdateSchema,
  uploadImageSchema,
} from './schemas';
import { importProducts, previewImport } from './import';
import * as service from './service';

const STAFF: Role[] = ['staff', 'admin'];

const audit = (action: string, entityType: string) => ({ action, entityType });

/** Expire storefront caches; updateTag also refreshes the current admin page. */
const expire = (...extra: string[]) => [tags.catalog, ...extra].forEach((tag) => updateTag(tag));

const IMAGE_KEYS = {
  products: productImageKey,
  categories: categoryImageKey,
  'size-charts': sizeChartImageKey,
};

export const uploadImageAction = defineAction(
  { schema: uploadImageSchema, auth: STAFF, audit: false }, // saved with the record that uses it
  async ({ file, folder }) =>
    storePublicImage(file, (extension) => IMAGE_KEYS[folder](randomUUID(), extension)),
);

// Categories
export const createCategoryAction = defineAction(
  { schema: categoryInputSchema, auth: STAFF, audit: audit('category.create', 'category') },
  async (input) => {
    const id = await service.createCategory(input);
    expire(tags.category(id));
    return { id };
  },
);

export const updateCategoryAction = defineAction(
  { schema: categoryUpdateSchema, auth: STAFF, audit: audit('category.update', 'category') },
  async ({ id, ...input }) => {
    await service.updateCategory(id, input);
    expire(tags.category(id));
    return { id };
  },
);

export const deleteCategoryAction = defineAction(
  { schema: idSchema, auth: STAFF, audit: audit('category.delete', 'category') },
  async ({ id }) => {
    await service.deleteCategory(id);
    expire(tags.category(id));
  },
);

export const reorderCategoriesAction = defineAction(
  {
    schema: z.object({ ids: z.array(uuidSchema).min(1).max(200) }),
    auth: STAFF,
    audit: audit('category.reorder', 'category'),
  },
  async ({ ids }) => {
    await service.reorderCategories(ids);
    expire();
  },
);

// Size charts
export const createSizeChartAction = defineAction(
  { schema: sizeChartInputSchema, auth: STAFF, audit: audit('size_chart.create', 'size_chart') },
  async (input) => {
    const id = await service.createSizeChart(input);
    expire(tags.sizeChart(id));
    return { id };
  },
);

export const updateSizeChartAction = defineAction(
  { schema: sizeChartUpdateSchema, auth: STAFF, audit: audit('size_chart.update', 'size_chart') },
  async ({ id, ...input }) => {
    await service.updateSizeChart(id, input);
    expire(tags.sizeChart(id));
    return { id };
  },
);

export const deleteSizeChartAction = defineAction(
  { schema: idSchema, auth: STAFF, audit: audit('size_chart.delete', 'size_chart') },
  async ({ id }) => {
    await service.deleteSizeChart(id);
    expire(tags.sizeChart(id));
  },
);

// Products
export const createProductAction = defineAction(
  { schema: productInputSchema, auth: STAFF, audit: audit('product.create', 'product') },
  async (input, { user }) => {
    const id = await service.createProduct(input, user!.id);
    expire(tags.product(id), tags.category(input.categoryId));
    return { id };
  },
);

export const updateProductAction = defineAction(
  { schema: productUpdateSchema, auth: STAFF, audit: audit('product.update', 'product') },
  async ({ id, version, ...input }, { user }) => {
    await service.updateProduct(id, version, input, user!.id);
    expire(tags.product(id), tags.category(input.categoryId));
    return { id };
  },
);

export const archiveProductsAction = defineAction(
  { schema: idsSchema, auth: STAFF, audit: audit('product.archive', 'product') },
  async ({ ids }) => {
    await service.archiveProducts(ids);
    expire(...ids.map(tags.product));
  },
);

export const deleteProductAction = defineAction(
  { schema: idSchema, auth: STAFF, audit: audit('product.delete', 'product') },
  async ({ id }) => {
    await service.deleteProduct(id);
    expire(tags.product(id));
  },
);

export const duplicateProductAction = defineAction(
  { schema: idSchema, auth: STAFF, audit: audit('product.duplicate', 'product') },
  async ({ id }) => {
    const copyId = await service.duplicateProduct(id);
    expire(tags.product(copyId));
    return { id: copyId };
  },
);

// Inventory
export const adjustStockAction = defineAction(
  { schema: adjustStockSchema, auth: STAFF, audit: audit('stock.adjust', 'variant') },
  async (input, { user }) => {
    const stock = await service.adjustStock(input, user!.id);
    expire();
    return { stock };
  },
);

// CSV import
export const previewImportAction = defineAction(
  { schema: importSchema, auth: STAFF, audit: false },
  async ({ csv }) => previewImport(csv),
);

export const importProductsAction = defineAction(
  { schema: importSchema, auth: STAFF, audit: audit('product.import', 'product') },
  async ({ csv }, { user }) => {
    const { created, updated, productIds } = await importProducts(csv, user!.id);
    if (productIds.length) expire(...productIds.map(tags.product));
    return { created, updated };
  },
);
