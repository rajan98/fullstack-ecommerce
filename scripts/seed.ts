/** pnpm db:seed */
import './lib/load-env';
import { sqlClient } from '@/db/client';
import { seed } from './lib/seed';

seed()
  .catch((error: Error) => {
    console.error('\n✗ Seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => sqlClient.end());
