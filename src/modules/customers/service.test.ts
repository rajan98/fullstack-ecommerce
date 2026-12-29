import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDatabaseUrl, withTestDb } from '../../../tests/helpers/db';
import type { AddressData } from './schemas';

const address: AddressData = {
  label: '',
  fullName: 'Asha Rao',
  phone: '+919876543210',
  line1: '12 MG Road',
  line2: '',
  landmark: '',
  city: 'Bengaluru',
  stateCode: '29',
  postalCode: '560001',
  country: 'IN',
  gstin: '',
  isDefaultShipping: false,
  isDefaultBilling: false,
};

describe.skipIf(!testDatabaseUrl)('address defaults', { timeout: 30_000 }, () => {
  const userId = `test-${randomUUID()}`;
  const otherId = `test-${randomUUID()}`;
  let service: typeof import('./service');
  let database: typeof import('@/db/client');
  let schema: typeof import('@/db/schema');

  const defaults = async () =>
    (await service.listAddresses(userId)).map((a) => [
      a.fullName,
      a.isDefaultShipping,
      a.isDefaultBilling,
    ]);

  beforeAll(async () => {
    [service, database, schema] = await withTestDb(() =>
      Promise.all([import('./service'), import('@/db/client'), import('@/db/schema')]),
    );
    await database.db
      .insert(schema.user)
      .values([userId, otherId].map((id) => ({ id, name: 'Test', email: `${id}@example.com` })));
  });

  afterAll(async () => {
    for (const id of [userId, otherId]) {
      await database.db.delete(schema.user).where(eq(schema.user.id, id));
    }
    await database.sqlClient.end();
  });

  it('keeps exactly one default of each kind through create, update and delete', async () => {
    const first = await service.createAddress(userId, address);
    expect(await defaults()).toEqual([['Asha Rao', true, true]]);

    const second = await service.createAddress(userId, {
      ...address,
      fullName: 'Office',
      isDefaultShipping: true,
    });
    expect(await defaults()).toEqual([
      ['Office', true, false],
      ['Asha Rao', false, true],
    ]);

    await service.setDefaultAddress(userId, second.id, 'billing');
    await service.deleteAddress(userId, second.id);
    expect(await defaults()).toEqual([['Asha Rao', true, true]]);
    expect(first.label).toBeNull();
  });

  it('never touches another customer’s address', async () => {
    const [mine] = await service.listAddresses(userId);
    await expect(service.getAddress(otherId, mine!.id)).rejects.toThrow('Address not found');
    await expect(service.deleteAddress(otherId, mine!.id)).rejects.toThrow('Address not found');
    await expect(service.updateAddress(otherId, mine!.id, address)).rejects.toThrow('not found');
    expect(await service.listAddresses(userId)).toHaveLength(1);
  });
});
