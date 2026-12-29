'use server';

import { refresh, updateTag } from 'next/cache';
import type { Role } from '@/core/types';
import { defineAction } from '@/lib/action';
import { tags } from '@/lib/cache-tags';
import { moderateReviewSchema, reviewIdSchema, reviewSchema } from './schemas';
import { deleteReview, moderateReview, submitReview } from './service';

const STAFF: Role[] = ['staff', 'admin'];

const audit = (action: string) => ({ action, entityType: 'review' });

/** The product page and the cards (stars) show the new rating. */
function expireRatings(productId: string) {
  updateTag(tags.product(productId));
  updateTag(tags.catalog);
}

export const submitReviewAction = defineAction(
  { schema: reviewSchema, feature: 'reviews' },
  async (input, { user }) => {
    const status = await submitReview(user!.id, input);
    if (status === 'approved') expireRatings(input.productId);
    else refresh(); // "waiting for approval" replaces the button
    return { status };
  },
);

export const moderateReviewAction = defineAction(
  {
    schema: moderateReviewSchema,
    auth: STAFF,
    feature: 'reviews',
    audit: audit('review.moderate'),
  },
  async ({ id, status }) => {
    expireRatings(await moderateReview(id, status));
  },
);

export const deleteReviewAction = defineAction(
  { schema: reviewIdSchema, auth: STAFF, feature: 'reviews', audit: audit('review.delete') },
  async ({ id }) => {
    expireRatings(await deleteReview(id));
  },
);
