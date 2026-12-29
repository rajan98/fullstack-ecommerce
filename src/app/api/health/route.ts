/** Liveness/readiness probe: booleans only, never configuration or secrets. */
import { sql } from 'drizzle-orm';
import { connection } from 'next/server';
import { getEmail } from '@/adapters/email';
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

export async function GET() {
  await connection(); // never prerender: this must run on every request
  const [database, storage, email] = await Promise.all([
    check('db', async () => Boolean(await db.execute(sql`select 1`))),
    check('storage', async () => {
      const { missing } = await getStorage().ensureBuckets({ dryRun: true });
      return missing.length === 0;
    }),
    check('email', async () => Boolean(getEmail())),
  ]);
  const ok = database && storage && email;

  return Response.json(
    { status: ok ? 'ok' : 'degraded', db: database, storage, email },
    { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
