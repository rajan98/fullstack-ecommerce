/** The cleanup job against a real database (see tests/helpers/db.ts). */
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDatabaseUrl, withTestDb } from '../../../tests/helpers/db';

describe.skipIf(!testDatabaseUrl)('cleanUp', () => {
  let cleanup: typeof import('./cleanup');
  let database: typeof import('@/db/client');
  let schema: typeof import('@/db/schema');
  const ids: string[] = [];

  beforeAll(async () => {
    [cleanup, database, schema] = await withTestDb(() =>
      Promise.all([import('./cleanup'), import('@/db/client'), import('@/db/schema')]),
    );
  }, 60_000);

  afterAll(async () => {
    await database.db.delete(schema.carts).where(inArray(schema.carts.id, ids));
  });

  it('removes only idle guest carts', async () => {
    const insert = async (updatedAt: Date) => {
      const [row] = await database.db
        .insert(schema.carts)
        .values({ updatedAt })
        .returning({ id: schema.carts.id });
      ids.push(row!.id);
      return row!.id;
    };
    const old = await insert(new Date(Date.now() - 31 * 86_400_000));
    const recent = await insert(new Date(Date.now() - 29 * 86_400_000));

    expect((await cleanup.cleanUp()).carts).toBeGreaterThanOrEqual(1);
    const exists = async (id: string) =>
      (await database.db.select().from(schema.carts).where(eq(schema.carts.id, id))).length === 1;
    expect(await exists(old)).toBe(false);
    expect(await exists(recent)).toBe(true);
  }, 30_000);
});
