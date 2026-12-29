/**
 * E2E test data: `prepare` seeds the store and creates test accounts, `cleanup` removes what the
 * run created. Usage: tsx --tsconfig tsconfig.scripts.json tests/e2e/support/db.ts prepare
 */
import '../../../scripts/lib/load-env';
import { inArray, like } from 'drizzle-orm';
import { getStorage } from '@/adapters/storage';
import { db, sqlClient } from '@/db/client';
import {
  auditLogs,
  orders,
  productImages,
  products,
  productVariants,
  rateLimit,
  rateLimits,
  user,
} from '@/db/schema';
import { auth } from '@/lib/auth';
import { seed } from '../../../scripts/lib/seed';
import { ADMIN_EMAIL, BUYER_EMAIL, E2E_SLUG_PREFIX, EMAIL_DOMAIN, PRODUCTS } from './data';

/** The tests write data, so a remote database must be allowed explicitly. */
function assertSafeDatabase() {
  const host = new URL(process.env.DATABASE_URL!).hostname;
  if (['localhost', '127.0.0.1'].includes(host) || process.env.E2E_ALLOW_REMOTE_DB === 'true') {
    return;
  }
  throw new Error(
    `E2E tests write test data and ${host} is not a local database. ` +
      'Set E2E_ALLOW_REMOTE_DB=true only for a disposable dev database, never production.',
  );
}

const testUsers = like(user.email, `%${EMAIL_DOMAIN}`);

async function cleanup() {
  await db.delete(orders).where(like(orders.email, `%${EMAIL_DOMAIN}`));

  const users = await db.select({ id: user.id }).from(user).where(testUsers);
  if (users.length > 0) {
    const ids = users.map((u) => u.id);
    await db.delete(auditLogs).where(inArray(auditLogs.actorId, ids));
    await db.delete(user).where(inArray(user.id, ids));
  }

  const created = await db
    .select({ id: products.id })
    .from(products)
    .where(like(products.slug, `${E2E_SLUG_PREFIX}%`));
  if (created.length > 0) {
    const ids = created.map((p) => p.id);
    const images = await db
      .select({ key: productImages.storageKey })
      .from(productImages)
      .where(inArray(productImages.productId, ids));
    for (const { key } of images) await getStorage().delete(key, 'public');
    await db.delete(products).where(inArray(products.id, ids));
  }
}

async function prepare() {
  await cleanup();
  // Earlier runs must not use up this run's sign-in and order limits.
  await db.delete(rateLimits);
  await db.delete(rateLimit);
  await seed();

  const password = process.env.E2E_PASSWORD!;
  await auth.api.createUser({
    body: { email: ADMIN_EMAIL, password, name: 'E2E Admin', role: 'admin' },
  });
  await auth.api.createUser({
    body: { email: BUYER_EMAIL, password, name: 'E2E Buyer', role: 'customer' },
  });
  await db.update(user).set({ emailVerified: true }).where(testUsers);

  const slugs = Object.values(PRODUCTS).map((p) => p.slug);
  const seeded = db.select({ id: products.id }).from(products).where(inArray(products.slug, slugs));
  await db
    .update(productVariants)
    .set({ stock: 25 })
    .where(inArray(productVariants.productId, seeded));
}

async function main() {
  assertSafeDatabase();
  await (process.argv[2] === 'cleanup' ? cleanup() : prepare());
}

main()
  .catch((error: Error) => {
    console.error('✗ E2E data:', error.message);
    process.exitCode = 1;
  })
  .finally(() => sqlClient.end());
