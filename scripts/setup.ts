/** pnpm run setup [--demo] — migrate, create buckets and admin, optionally seed, then check. */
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

  const { sqlClient } = await import('@/db/client');
  try {
    const { createAdmin } = await import('./lib/create-admin');
    console.log(`✓ Admin: ${await createAdmin()}`);

    if (process.argv.includes('--demo')) {
      const { seed } = await import('./lib/seed');
      await seed();
    } else if (config.features.cmsPages) {
      // The footer links to the policy pages, so a store without demo data needs them too.
      const { seedPages } = await import('./lib/seed-pages');
      console.log(`✓ Added ${await seedPages()} page templates`);
    }
  } finally {
    await sqlClient.end();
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
