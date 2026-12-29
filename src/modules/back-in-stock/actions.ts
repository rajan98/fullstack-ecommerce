'use server';

import { defineAction } from '@/lib/action';
import { backInStockSchema } from './schemas';
import { requestBackInStock } from './service';

/** Public; rate limited in Phase 12. */
export const requestBackInStockAction = defineAction(
  { schema: backInStockSchema, auth: 'public', feature: 'backInStock' },
  async ({ website, ...request }, { user }) => {
    if (website) return; // Pretend it worked, so bots don't adapt.
    await requestBackInStock(request, user?.id ?? null);
  },
);
