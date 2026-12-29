import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      // `server-only` throws outside React Server Components; stub it for tests.
      'server-only': path.resolve(import.meta.dirname, 'tests/helpers/empty.ts'),
    },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
    // Servers run in UTC; tests prove dates still render in the store time zone.
    env: { TZ: 'UTC' },
    // Integration tests share one database and restore its invoice counters.
    fileParallelism: !process.env.TEST_DATABASE_URL,
  },
});
