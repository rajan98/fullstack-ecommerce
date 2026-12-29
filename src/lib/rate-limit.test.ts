/** Rate limit counting against a real database (see tests/helpers/db.ts). */
import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDatabaseUrl, withTestDb } from '../../tests/helpers/db';

describe.skipIf(!testDatabaseUrl)('rateLimit', () => {
  const key = `test:${randomUUID()}`;
  let limiter: typeof import('./rate-limit');
  let database: typeof import('@/db/client');
  let schema: typeof import('@/db/schema');

  beforeAll(async () => {
    [limiter, database, schema] = await withTestDb(() =>
      Promise.all([import('./rate-limit'), import('@/db/client'), import('@/db/schema')]),
    );
  }, 60_000);

  afterAll(async () => {
    await database.db.delete(schema.rateLimits).where(eq(schema.rateLimits.key, key));
  });

  it('blocks past the limit, and allows again after the window', async () => {
    const results = await Promise.all(
      Array.from({ length: 4 }, () => limiter.rateLimit(key, 3, 600)),
    );
    expect(results.filter((wait) => wait === 0)).toHaveLength(3);
    expect(Math.max(...results)).toBeGreaterThan(590);

    await database.db
      .update(schema.rateLimits)
      .set({ windowStart: sql`now() - interval '11 minutes'` })
      .where(eq(schema.rateLimits.key, key));
    expect(await limiter.rateLimit(key, 3, 600)).toBe(0);
  }, 30_000);
});
