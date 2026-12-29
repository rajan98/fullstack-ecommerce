import './scripts/lib/load-env';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/db/schema/index.ts',
  out: './drizzle',
  dialect: 'postgresql',
  // Session pooler / direct connection; the transaction pooler breaks migrations.
  dbCredentials: { url: process.env.DIRECT_DATABASE_URL ?? '' },
});
