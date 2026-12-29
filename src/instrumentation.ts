/** Fail fast on server start when required env vars are missing. */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') await import('@/config/env');
}
