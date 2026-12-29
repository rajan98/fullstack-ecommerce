'use server';

import { z } from 'zod';
import { defineAction } from '@/lib/action';
import { uuidSchema } from '@/lib/validation';
import { getProductCardsByIds } from '@/modules/catalog/storefront';
import { MAX_RECENT } from './history';

/** Cards for the ids kept in the visitor's browser; public data, needed by guests. */
export const getRecentProductsAction = defineAction(
  {
    schema: z.object({ ids: z.array(uuidSchema).max(MAX_RECENT) }),
    auth: 'public',
    feature: 'recentlyViewed',
  },
  async ({ ids }) => getProductCardsByIds(ids),
);
