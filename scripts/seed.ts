/** pnpm db:seed (demo catalog) · --large adds performance data · --large-remove deletes it. */
import './lib/load-env';
import { sqlClient } from '@/db/client';
import { seed } from './lib/seed';
import { removeLarge, seedLarge } from './lib/seed-large';

const task = process.argv.includes('--large')
  ? seedLarge
  : process.argv.includes('--large-remove')
    ? removeLarge
    : seed;

task()
  .catch((error: Error) => {
    console.error('\n✗ Seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => sqlClient.end());
