/** Provider health for /api/health and the admin settings page; never returns secret values. */
import 'server-only';
import { sql } from 'drizzle-orm';
import { getEmail } from '@/adapters/email';
import { getShipping } from '@/adapters/shipping';
import { getStorage } from '@/adapters/storage';
import { db } from '@/db/client';
import { logger } from '@/lib/logger';

async function check(name: string, task: () => Promise<boolean>): Promise<boolean> {
  try {
    return await task();
  } catch (error) {
    logger.error(`Health check failed: ${name}`, { error });
    return false;
  }
}

export const checkDatabase = () =>
  check('db', async () => Boolean(await db.execute(sql`select 1`)));

export const checkStorage = () =>
  check('storage', async () => {
    const { missing } = await getStorage().ensureBuckets({ dryRun: true });
    return missing.length === 0;
  });

export const checkEmail = () => check('email', async () => Boolean(getEmail()));

export const checkShipping = () =>
  check('shipping', async () => {
    await getShipping().checkSetup?.();
    return true;
  });
