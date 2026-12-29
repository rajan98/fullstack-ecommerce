import { randomUUID } from 'node:crypto';
import { inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDatabaseUrl, withTestDb } from '../../../tests/helpers/db';

describe.skipIf(!testDatabaseUrl)('customer admin', { timeout: 60_000 }, () => {
  const run = randomUUID().slice(0, 8);
  const [adminId, otherId] = [`test-admin-${run}`, `test-customer-${run}`];
  let service: typeof import('./admin-service');
  let database: typeof import('@/db/client');
  let schema: typeof import('@/db/schema');

  beforeAll(async () => {
    [service, database, schema] = await withTestDb(() =>
      Promise.all([import('./admin-service'), import('@/db/client'), import('@/db/schema')]),
    );
    await database.db.insert(schema.user).values([
      { id: adminId, name: 'Admin', email: `${adminId}@example.com`, role: 'admin' },
      { id: otherId, name: 'Buyer', email: `${otherId}@example.com` },
    ]);
  });

  afterAll(async () => {
    await database.db.delete(schema.user).where(inArray(schema.user.id, [adminId, otherId]));
  });

  it('lets admins change other roles but never their own', async () => {
    await expect(service.changeRole(adminId, adminId, 'customer')).rejects.toThrow('your own');
    await expect(service.changeRole(otherId, adminId, 'customer')).rejects.toThrow('Only admins');
    await service.changeRole(adminId, otherId, 'staff');
    expect((await service.getCustomer(otherId)).role).toBe('staff');
  });

  it('lists customers with their order totals', async () => {
    const params = { q: run, page: 1, pageSize: 10, sort: 'spent', dir: 'desc' } as const;
    const page = await service.listCustomers(params);
    expect(page.total).toBe(2);
    expect(page.items[0]).toMatchObject({ orders: 0, spent: 0 });
  });
});
