'use server';

import { defineAction } from '@/lib/action';
import { newsletterTokenSchema, subscribeSchema } from './schemas';
import { confirmSubscription, subscribe, unsubscribe } from './service';

/** Public; rate limited in Phase 12. */
export const subscribeAction = defineAction(
  { schema: subscribeSchema, auth: 'public', feature: 'newsletter' },
  async ({ email, website }) => {
    if (website) return; // Pretend it worked, so bots don't adapt.
    await subscribe(email);
  },
);

export const confirmSubscriptionAction = defineAction(
  { schema: newsletterTokenSchema, auth: 'public', feature: 'newsletter' },
  async ({ token }) => ({ done: await confirmSubscription(token) }),
);

export const unsubscribeAction = defineAction(
  { schema: newsletterTokenSchema, auth: 'public', feature: 'newsletter' },
  async ({ token }) => ({ done: await unsubscribe(token) }),
);
