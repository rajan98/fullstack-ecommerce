/** Cached page reads; page actions expire them. Call only at request time (no DB at build). */
import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { tags } from '@/lib/cache-tags';
import * as service from './service';

export async function getPublishedPage(slug: string) {
  'use cache';
  cacheTag(tags.page(slug));
  cacheLife('hours');
  return service.getPublishedPage(slug);
}

export async function listPublishedPages() {
  'use cache';
  cacheTag(tags.pages);
  cacheLife('hours');
  return service.listPublishedPages();
}
