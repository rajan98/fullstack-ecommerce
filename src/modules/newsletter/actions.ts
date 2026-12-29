'use server';

import { defineAction } from '@/lib/action';
import { newsletterTokenSchema, subscribeSchema } from './schemas';
import { confirmSubscription, subscribe, unsubscribe } from './service';

/** Public: anyone can sign up; nothing is sent beyond the confirmation until they confirm. */
export const subscribeAction = defineAction(
  { schema: subscribeSchema, auth: 'public', feature: 'newsletter', rateLimit: 'newsletter' },
  async ({ email, website }) => {
    if (website) return; // Pretend it worked, so bots don't adapt.
    await subscribe(email);
  },
);

/** Public: the unguessable token from the email is the proof. */
export const confirmSubscriptionAction = defineAction(
  { schema: newsletterTokenSchema, auth: 'public', feature: 'newsletter' },
  async ({ token }) => ({ done: await confirmSubscription(token) }),
);

export const unsubscribeAction = defineAction(
  { schema: newsletterTokenSchema, auth: 'public', feature: 'newsletter' },
  async ({ token }) => ({ done: await unsubscribe(token) }),
);
