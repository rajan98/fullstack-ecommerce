/** The double opt-in flow against a real database (see tests/helpers/db.ts). */
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { testDatabaseUrl, withTestDb } from '../../../tests/helpers/db';

const send = vi.hoisted(() => vi.fn());
vi.mock('@/modules/notifications/send', () => ({ sendNewsletterConfirmation: send }));

describe.skipIf(!testDatabaseUrl)('newsletter', () => {
  const email = `news-${randomUUID().slice(0, 8)}@example.com`;
  let service: typeof import('./service');
  let database: typeof import('@/db/client');
  let schema: typeof import('@/db/schema');

  beforeAll(async () => {
    [service, database, schema] = await withTestDb(() =>
      Promise.all([import('./service'), import('@/db/client'), import('@/db/schema')]),
    );
  }, 60_000);

  const where = () => eq(schema.newsletterSubscribers.email, email);
  const subscriber = async () =>
    (await database.db.select().from(schema.newsletterSubscribers).where(where()))[0]!;

  afterAll(async () => {
    await database.db.delete(schema.newsletterSubscribers).where(where());
  });

  it('confirms and unsubscribes with the emailed token', async () => {
    await service.subscribe(email);
    await service.subscribe(email); // Too soon to email again.
    expect(send).toHaveBeenCalledTimes(1);
    const { token, status } = await subscriber();
    expect(status).toBe('pending');
    expect(send.mock.calls[0]![0].confirmUrl).toContain(token);

    expect(await service.confirmSubscription('wrong-token')).toBe(false);
    expect(await service.confirmSubscription(token)).toBe(true);
    expect((await subscriber()).status).toBe('subscribed');

    await service.subscribe(email); // Already subscribed: quiet.
    expect(send).toHaveBeenCalledTimes(1);

    expect(await service.unsubscribe(token)).toBe(true);
    expect(await service.confirmSubscription(token)).toBe(false);
    expect((await subscriber()).status).toBe('unsubscribed');
  }, 60_000);
});
