/** Customer profile and address book. Every query is scoped to the owner's userId. */
import 'server-only';
import { and, desc, eq } from 'drizzle-orm';
import { NotFoundError } from '@/core/errors';
import { db, type Tx } from '@/db/client';
import { addresses, user } from '@/db/schema';
import type { AddressData } from './schemas';

export type Address = typeof addresses.$inferSelect;
export type DefaultKind = 'shipping' | 'billing';

const DEFAULT_COLUMN = { shipping: 'isDefaultShipping', billing: 'isDefaultBilling' } as const;

const owned = (userId: string, id: string) =>
  and(eq(addresses.id, id), eq(addresses.userId, userId));

/** Empty optional fields are stored as NULL. */
function toRow(data: AddressData) {
  const orNull = (value: string) => value || null;
  return {
    ...data,
    label: orNull(data.label),
    line2: orNull(data.line2),
    landmark: orNull(data.landmark),
    gstin: orNull(data.gstin),
  };
}

/** Unset the current default(s) before another address takes over. */
async function clearDefaults(tx: Tx, userId: string, kinds: DefaultKind[]) {
  for (const kind of kinds) {
    const column = DEFAULT_COLUMN[kind];
    await tx
      .update(addresses)
      .set({ [column]: false })
      .where(and(eq(addresses.userId, userId), eq(addresses[column], true)));
  }
}

const requestedDefaults = (data: AddressData): DefaultKind[] =>
  (['shipping', 'billing'] as const).filter((kind) => data[DEFAULT_COLUMN[kind]]);

export async function listAddresses(userId: string): Promise<Address[]> {
  return db
    .select()
    .from(addresses)
    .where(eq(addresses.userId, userId))
    .orderBy(desc(addresses.isDefaultShipping), desc(addresses.createdAt));
}

export async function getAddress(userId: string, id: string): Promise<Address> {
  const [row] = await db.select().from(addresses).where(owned(userId, id));
  if (!row) throw new NotFoundError('Address not found');
  return row;
}

/** The first address becomes the default for shipping and billing. */
export async function createAddress(userId: string, data: AddressData): Promise<Address> {
  return db.transaction(async (tx) => {
    const [any] = await tx
      .select({ id: addresses.id })
      .from(addresses)
      .where(eq(addresses.userId, userId))
      .limit(1);
    const values = any ? data : { ...data, isDefaultShipping: true, isDefaultBilling: true };
    await clearDefaults(tx, userId, requestedDefaults(values));
    const [row] = await tx
      .insert(addresses)
      .values({ ...toRow(values), userId })
      .returning();
    return row!;
  });
}

export async function updateAddress(userId: string, id: string, data: AddressData): Promise<void> {
  await getAddress(userId, id);
  await db.transaction(async (tx) => {
    await clearDefaults(tx, userId, requestedDefaults(data));
    await tx.update(addresses).set(toRow(data)).where(owned(userId, id));
  });
}

/** Deleting a default promotes the newest remaining address. */
export async function deleteAddress(userId: string, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [removed] = await tx.delete(addresses).where(owned(userId, id)).returning();
    if (!removed) throw new NotFoundError('Address not found');

    const [next] = await tx
      .select({ id: addresses.id })
      .from(addresses)
      .where(eq(addresses.userId, userId))
      .orderBy(desc(addresses.createdAt))
      .limit(1);
    if (!next) return;
    for (const column of Object.values(DEFAULT_COLUMN)) {
      if (removed[column]) {
        await tx
          .update(addresses)
          .set({ [column]: true })
          .where(eq(addresses.id, next.id));
      }
    }
  });
}

export async function setDefaultAddress(
  userId: string,
  id: string,
  kind: DefaultKind,
): Promise<void> {
  await getAddress(userId, id);
  await db.transaction(async (tx) => {
    await clearDefaults(tx, userId, [kind]);
    await tx
      .update(addresses)
      .set({ [DEFAULT_COLUMN[kind]]: true })
      .where(owned(userId, id));
  });
}

export async function getProfile(userId: string) {
  const [row] = await db
    .select({ name: user.name, email: user.email, phone: user.phone })
    .from(user)
    .where(eq(user.id, userId));
  if (!row) throw new NotFoundError('Account not found');
  return row;
}

export async function updateProfile(userId: string, data: { name: string; phone: string }) {
  await db
    .update(user)
    .set({ name: data.name, phone: data.phone || null })
    .where(eq(user.id, userId));
}
