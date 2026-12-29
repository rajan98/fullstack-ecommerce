'use server';

import { defineAction } from '@/lib/action';
import { backInStockSchema } from './schemas';
import { requestBackInStock } from './service';

/** Public: shoppers without an account can ask to hear when a size returns. */
export const requestBackInStockAction = defineAction(
  { schema: backInStockSchema, auth: 'public', feature: 'backInStock', rateLimit: 'backInStock' },
  async ({ website, ...request }, { user }) => {
    if (website) return; // Pretend it worked, so bots don't adapt.
    await requestBackInStock(request, user?.id ?? null);
  },
);
