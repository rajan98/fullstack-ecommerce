/** Prepares test data before the run; the returned teardown removes it. */
import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

const run = (task: 'prepare' | 'cleanup') =>
  execSync(`pnpm tsx --tsconfig tsconfig.scripts.json tests/e2e/support/db.ts ${task}`, {
    stdio: 'inherit',
  });

export default function globalSetup() {
  // A fresh password per run; the specs read it from the environment.
  process.env.E2E_PASSWORD = `E2e-${randomBytes(12).toString('base64url')}`;
  run('prepare');
  return () => run('cleanup');
}
