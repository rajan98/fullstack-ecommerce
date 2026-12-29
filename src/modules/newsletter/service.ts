/** Double opt-in newsletter list. Campaigns are sent from other tools via the CSV export. */
import 'server-only';
import { randomBytes } from 'node:crypto';
import { and, count, desc, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { newsletterSubscribers } from '@/db/schema';
import { contains, paginate } from '@/lib/db-helpers';
import type { ListParams } from '@/lib/list-params';
import { absoluteUrl } from '@/lib/utils';
import { sendNewsletterConfirmation } from '@/modules/notifications/send';
import type { SubscriberStatus } from './labels';

/** Don't email the same pending address again within this time. */
const RESEND_AFTER_MS = 5 * 60_000;

export const unsubscribeUrl = (token: string) =>
  absoluteUrl(`/newsletter/unsubscribe?token=${token}`);

/** Always succeeds quietly, so nobody can find out who is subscribed. */
export async function subscribe(email: string) {
  const [existing] = await db
    .select()
    .from(newsletterSubscribers)
    .where(eq(newsletterSubscribers.email, email));
  if (existing?.status === 'subscribed') return;
  if (
    existing?.status === 'pending' &&
    Date.now() - existing.updatedAt.getTime() < RESEND_AFTER_MS
  ) {
    return;
  }
  // The token stays the same, so links in earlier emails keep working.
  const token = existing?.token ?? randomBytes(32).toString('base64url');
  await db
    .insert(newsletterSubscribers)
    .values({ email, token, status: 'pending' })
    .onConflictDoUpdate({
      target: newsletterSubscribers.email,
      set: { status: 'pending', updatedAt: new Date() },
    });
  await sendNewsletterConfirmation({
    to: email,
    confirmUrl: absoluteUrl(`/newsletter/confirm?token=${token}`),
    unsubscribeUrl: unsubscribeUrl(token),
  });
}

/** False for unknown links and addresses that have unsubscribed since. */
export async function confirmSubscription(token: string): Promise<boolean> {
  const [confirmed] = await db
    .update(newsletterSubscribers)
    .set({ status: 'subscribed', confirmedAt: new Date() })
    .where(and(eq(newsletterSubscribers.token, token), eq(newsletterSubscribers.status, 'pending')))
    .returning({ id: newsletterSubscribers.id });
  if (confirmed) return true;
  const [row] = await db
    .select({ status: newsletterSubscribers.status })
    .from(newsletterSubscribers)
    .where(eq(newsletterSubscribers.token, token));
  return row?.status === 'subscribed';
}

export async function unsubscribe(token: string): Promise<boolean> {
  const rows = await db
    .update(newsletterSubscribers)
    .set({ status: 'unsubscribed' })
    .where(eq(newsletterSubscribers.token, token))
    .returning({ id: newsletterSubscribers.id });
  return rows.length > 0;
}

export async function listSubscribers(
  params: ListParams<'createdAt' | 'email'>,
  { status }: { status?: SubscriberStatus } = {},
) {
  const where = and(
    params.q ? contains(newsletterSubscribers.email, params.q) : undefined,
    status ? eq(newsletterSubscribers.status, status) : undefined,
  );
  const column = newsletterSubscribers[params.sort];
  return paginate(
    params,
    (limit, offset) =>
      db
        .select()
        .from(newsletterSubscribers)
        .where(where)
        .orderBy(params.dir === 'asc' ? column : desc(column))
        .limit(limit)
        .offset(offset),
    async () => (await db.select({ n: count() }).from(newsletterSubscribers).where(where))[0]!.n,
  );
}

/** All addresses (optionally one status) for the CSV export. */
export async function exportSubscribers(status?: SubscriberStatus) {
  return db
    .select()
    .from(newsletterSubscribers)
    .where(status ? eq(newsletterSubscribers.status, status) : undefined)
    .orderBy(newsletterSubscribers.createdAt);
}
