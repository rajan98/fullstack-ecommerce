/** pnpm create-admin */
import './lib/load-env';
import { sqlClient } from '@/db/client';
import { createAdmin } from './lib/create-admin';

createAdmin()
  .then((result) => console.log(`✓ ${result}`))
  .catch((error: Error) => {
    console.error('✗ Could not create admin:', error.message);
    process.exitCode = 1;
  })
  .finally(() => sqlClient.end());
