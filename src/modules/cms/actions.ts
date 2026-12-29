'use server';

import { updateTag } from 'next/cache';
import { AppError } from '@/core/errors';
import { defineAction } from '@/lib/action';
import { tags } from '@/lib/cache-tags';
import { STAFF_ROLES as STAFF } from '@/modules/auth/roles';
import { sendContactMessage } from '@/modules/notifications/send';
import { contactSchema, pageIdSchema, pageSchema, pageUpdateSchema } from './schemas';
import * as service from './service';

const audit = (action: string) => ({ action, entityType: 'page' });

const expire = (...slugs: string[]) => {
  updateTag(tags.pages);
  for (const slug of new Set(slugs)) updateTag(tags.page(slug));
};

export const createPageAction = defineAction(
  { schema: pageSchema, auth: STAFF, feature: 'cmsPages', audit: audit('page.create') },
  async (data) => {
    const id = await service.createPage(data);
    expire(data.slug);
    return { id };
  },
);

export const updatePageAction = defineAction(
  { schema: pageUpdateSchema, auth: STAFF, feature: 'cmsPages', audit: audit('page.update') },
  async ({ id, ...data }) => {
    expire(await service.updatePage(id, data), data.slug);
    return { id };
  },
);

export const deletePageAction = defineAction(
  { schema: pageIdSchema, auth: STAFF, feature: 'cmsPages', audit: audit('page.delete') },
  async ({ id }) => {
    expire(await service.deletePage(id));
  },
);

/** Public: visitors write to us. The honeypot and rate limit hold off bots. */
export const sendContactMessageAction = defineAction(
  { schema: contactSchema, auth: 'public', feature: 'cmsPages', rateLimit: 'contact' },
  async ({ website, ...message }) => {
    if (website) return; // Pretend it worked, so bots don't adapt.
    if (!(await sendContactMessage(message))) {
      throw new AppError(
        'EMAIL_FAILED',
        'We couldn’t send your message. Please email or call us instead.',
        502,
      );
    }
  },
);
