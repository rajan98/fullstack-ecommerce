/** pnpm db:reset [--seed] — drop every table and rebuild from migrations. Dev databases only. */
import './lib/load-env';
import postgres from 'postgres';
import { runMigrations } from './lib/migrate';

// Drops only our objects; dropping the whole schema would remove Supabase's role grants.
const DROP_ALL = `
  DROP SCHEMA IF EXISTS drizzle CASCADE;
  DO $$
  DECLARE item record;
  BEGIN
    FOR item IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
      EXECUTE format('DROP TABLE IF EXISTS public.%I CASCADE', item.tablename);
    END LOOP;
    FOR item IN SELECT sequencename FROM pg_sequences WHERE schemaname = 'public' LOOP
      EXECUTE format('DROP SEQUENCE IF EXISTS public.%I CASCADE', item.sequencename);
    END LOOP;
    FOR item IN SELECT typname FROM pg_type
      WHERE typnamespace = 'public'::regnamespace AND typtype = 'e' LOOP
      EXECUTE format('DROP TYPE IF EXISTS public.%I CASCADE', item.typname);
    END LOOP;
    DROP FUNCTION IF EXISTS public.immutable_array_to_string(text[], text);
  END $$;
`;

async function reset() {
  if (process.env.ALLOW_DB_RESET !== 'true' || process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to reset: set ALLOW_DB_RESET=true (never for production).');
  }
  const url = process.env.DIRECT_DATABASE_URL;
  if (!url) throw new Error('DIRECT_DATABASE_URL is not set');

  const client = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await client.unsafe(DROP_ALL);
  } finally {
    await client.end();
  }
  console.log('✓ Dropped all tables');
  await runMigrations();
  console.log('✓ Migrations applied');

  if (process.argv.includes('--seed')) {
    const { seed } = await import('./lib/seed');
    const { sqlClient } = await import('@/db/client');
    try {
      await seed();
    } finally {
      await sqlClient.end();
    }
  }
}

reset().catch((error: Error) => {
  console.error('✗', error.message);
  process.exit(1);
});
