/**
 * Integration tests run against TEST_DATABASE_URL (a disposable, migrated database) and are
 * skipped without it. Usage: const service = await withTestDb(() => import('@/modules/x/service'))
 */
export const testDatabaseUrl = process.env.TEST_DATABASE_URL;

/** Load modules that import `db` so they connect to the test database. */
export async function withTestDb<T>(load: () => Promise<T>): Promise<T> {
  process.env.DATABASE_URL = testDatabaseUrl;
  process.env.SKIP_ENV_VALIDATION = '1';
  return load();
}
