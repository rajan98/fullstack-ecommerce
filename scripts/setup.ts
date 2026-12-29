/** pnpm run setup [--demo] — migrate, create buckets, optionally seed, then check. Safe to re-run. */
import './lib/load-env';
import { config } from '@/config';
import { parseEnv } from '@/config/env-schema';
import { printChecks, runChecks } from './lib/checks';
import { runMigrations } from './lib/migrate';

async function setup() {
  parseEnv(process.env, config); // fail early with the list of missing variables
  await runMigrations();
  console.log('✓ Migrations applied');

  const { getStorage } = await import('@/adapters/storage');
  const { missing } = await getStorage().ensureBuckets();
  console.log(missing.length ? `✓ Created buckets: ${missing.join(', ')}` : '✓ Buckets ready');

  // The admin user step is added in Phase 02.

  if (process.argv.includes('--demo')) {
    const { seed } = await import('./lib/seed');
    const { sqlClient } = await import('@/db/client');
    try {
      await seed();
    } finally {
      await sqlClient.end();
    }
  }

  console.log('');
  if (!printChecks(await runChecks())) process.exitCode = 1;
}

setup().then(
  () => process.exit(),
  (error: Error) => {
    console.error('✗', error.message);
    process.exit(1);
  },
);
