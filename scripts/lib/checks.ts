/** Health checks used by `pnpm run doctor` and `pnpm run setup`. Never prints secret values. */
import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import { config } from '@/config';
import { parseEnv } from '@/config/env-schema';

export type Check = { name: string; status: 'ok' | 'warn' | 'fail'; detail?: string };

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

async function run(name: string, task: () => Promise<Omit<Check, 'name'>>): Promise<Check> {
  try {
    return { name, ...(await task()) };
  } catch (error) {
    return { name, status: 'fail', detail: message(error) };
  }
}

async function withDb<T>(url: string | undefined, query: (sql: postgres.Sql) => Promise<T>) {
  if (!url) throw new Error('not set in .env');
  const sql = postgres(url, { max: 1, prepare: false, connect_timeout: 15, onnotice: () => {} });
  try {
    return await query(sql);
  } finally {
    await sql.end({ timeout: 2 });
  }
}

function migrationCount(): number {
  const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')) as {
    entries: unknown[];
  };
  return journal.entries.length;
}

async function databaseChecks(): Promise<Check[]> {
  const direct = process.env.DIRECT_DATABASE_URL;
  return [
    await run('Database (DATABASE_URL)', async () => {
      await withDb(process.env.DATABASE_URL, (sql) => sql`select 1`);
      return { status: 'ok' };
    }),
    await run('Migrations', async () => {
      const [row] = await withDb(direct, async (sql) => {
        const [found] = await sql`select to_regclass('drizzle.__drizzle_migrations') as name`;
        if (!found?.name) return [{ count: 0 }];
        return sql`select count(*)::int as count from drizzle.__drizzle_migrations`;
      });
      const pending = migrationCount() - Number(row!.count);
      return pending > 0
        ? { status: 'fail', detail: `${pending} pending — run pnpm db:migrate` }
        : { status: 'ok' };
    }),
    await run('Row Level Security', async () => {
      const unprotected = await withDb(
        direct,
        (sql) => sql<{ relname: string }[]>`
          select relname from pg_class
          where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`,
      );
      return unprotected.length
        ? { status: 'fail', detail: `RLS off: ${unprotected.map((t) => t.relname).join(', ')}` }
        : { status: 'ok' };
    }),
  ];
}

/** Adapters read validated env on import, so only load them once env passed. */
async function providerChecks(): Promise<Check[]> {
  return [
    await run(`Storage (${config.providers.storage})`, async () => {
      const { getStorage } = await import('@/adapters/storage');
      const { missing } = await getStorage().ensureBuckets({ dryRun: true });
      return missing.length
        ? { status: 'warn', detail: `missing ${missing.join(', ')} — run pnpm run setup` }
        : { status: 'ok' };
    }),
    await run(`Email (${config.providers.email})`, async () => {
      const { getEmail } = await import('@/adapters/email');
      getEmail();
      return config.providers.email === 'console'
        ? { status: 'warn', detail: 'emails are written to .emails/, not sent' }
        : { status: 'ok' };
    }),
    await run(`Shipping (${config.providers.shipping})`, async () => {
      const { getShipping } = await import('@/adapters/shipping');
      const shipping = getShipping();
      await shipping.checkSetup?.();
      return { status: 'ok', detail: shipping.automated ? undefined : 'staff add tracking' };
    }),
  ];
}

export async function runChecks(): Promise<Check[]> {
  const checks: Check[] = [{ name: 'site.config.ts', status: 'ok' }];
  let envOk = false;
  checks.push(
    await run('Environment variables', async () => {
      parseEnv(process.env, config);
      envOk = true;
      return { status: 'ok' };
    }),
  );
  checks.push(...(await databaseChecks()));
  if (envOk) checks.push(...(await providerChecks()));

  const enabled = Object.entries(config.payments).filter(([, method]) => method.enabled);
  const testKeys =
    config.payments.razorpay.enabled && process.env.RAZORPAY_KEY_ID?.startsWith('rzp_test_');
  checks.push({
    name: 'Payments',
    status: testKeys ? 'warn' : 'ok',
    detail: `${enabled.map(([id]) => id).join(', ')}${testKeys ? ' (Razorpay TEST keys)' : ''}`,
  });
  if (!process.env.CRON_SECRET) {
    checks.push({
      name: 'CRON_SECRET',
      status: 'warn',
      detail: 'not set: unpaid orders are not expired automatically',
    });
  }
  if (config.tax.mode === 'gst' && !config.tax.gst.gstin) {
    checks.push({ name: 'GST', status: 'warn', detail: 'no GSTIN: orders carry no GST' });
  }
  return checks;
}

/** Print a ✓ / ! / ✗ table; returns false when anything failed. */
export function printChecks(checks: Check[]): boolean {
  const icon = { ok: '✓', warn: '!', fail: '✗' };
  for (const { name, status, detail } of checks) {
    console.log(`${icon[status]} ${name.padEnd(28)} ${detail ?? ''}`.trimEnd());
  }
  return checks.every((c) => c.status !== 'fail');
}
