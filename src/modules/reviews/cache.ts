/** Cached public review reads; review actions expire the product's tag. */
import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { tags } from '@/lib/cache-tags';
import * as service from './service';

export async function getReviewSummary(productId: string) {
  'use cache';
  cacheTag(tags.product(productId));
  cacheLife('hours');
  return service.getReviewSummary(productId);
}

export async function listApprovedReviews(productId: string, page: number) {
  'use cache';
  cacheTag(tags.product(productId));
  cacheLife('hours');
  return service.listApprovedReviews(productId, page);
}
