/** Apply pending Drizzle migrations over the direct/session connection. */
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

export async function runMigrations(url = process.env.DIRECT_DATABASE_URL): Promise<void> {
  if (!url) throw new Error('DIRECT_DATABASE_URL is not set (session pooler, port 5432)');
  const client = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await migrate(drizzle(client), { migrationsFolder: 'drizzle' });
  } finally {
    await client.end();
  }
}
