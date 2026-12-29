/** End-to-end tests (`pnpm build`, then `pnpm test:e2e`). See docs/specs/testing.md. */
import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

for (const file of ['.env.local', '.env']) if (existsSync(file)) process.loadEnvFile(file);

const baseURL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export default defineConfig({
  testDir: 'tests/e2e',
  // All specs share one database, so they run one at a time.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  globalSetup: './tests/e2e/support/global-setup.ts',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    { name: 'chromium', use: devices['Desktop Chrome'], dependencies: ['setup'] },
  ],
  webServer: {
    command: `pnpm start --port ${new URL(baseURL).port || 3000}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    env: { CRON_SECRET: process.env.CRON_SECRET || 'e2e-only-cron-secret' },
  },
});
