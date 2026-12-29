/**
 * Cached storefront reads. Every admin change expires tags.catalog (and the record's tag), so
 * edits show at once; cacheLife covers changes made outside the app (seeds, scripts).
 * Call only at request time (after params/searchParams or connection()): builds have no database.
 */
import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { tags } from '@/lib/cache-tags';
import * as storefront from './storefront';
import type { ProductFilters } from './storefront-filters';

function cacheCatalog(...extra: string[]) {
  cacheTag(tags.catalog, ...extra);
  cacheLife('hours');
}

export async function listProducts(filters: ProductFilters, categoryIds?: string[]) {
  'use cache';
  cacheCatalog();
  return storefront.listStorefrontProducts(filters, categoryIds);
}

export async function getFacets(scope: storefront.ListingScope) {
  'use cache';
  cacheCatalog();
  return storefront.getFacets(scope);
}

export async function getCategoryMenu() {
  'use cache';
  cacheCatalog();
  return storefront.getCategoryMenu();
}

export async function getCategoryByPath(slugs: string[]) {
  'use cache';
  const category = await storefront.getCategoryByPath(slugs);
  cacheCatalog(...(category ? [tags.category(category.id)] : []));
  return category;
}

export async function getProduct(slug: string) {
  'use cache';
  const product = await storefront.getProductBySlug(slug);
  cacheCatalog(...(product ? [tags.product(product.id)] : []));
  return product;
}

export async function getRelatedProducts(slug: string) {
  'use cache';
  cacheCatalog();
  const product = await storefront.getProductBySlug(slug);
  return product ? storefront.getRelatedProducts(product) : [];
}

export async function getSitemapEntries() {
  'use cache';
  cacheCatalog();
  return storefront.getSitemapEntries();
}

export async function getHomeRows() {
  'use cache';
  cacheCatalog();
  const [featured, newArrivals, bestSellers] = await Promise.all([
    storefront.getFeaturedProducts(),
    storefront.getNewArrivals(),
    storefront.getBestSellers(),
  ]);
  return { featured, newArrivals, bestSellers };
}
