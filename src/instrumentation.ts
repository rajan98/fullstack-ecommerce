/** Fail fast on server start when required env vars are missing. */
import type { Instrumentation } from 'next';
import { redact } from '@/lib/redact';

export async function register() {
  // Next.js and libraries log raw errors; database errors would include query values.
  for (const method of ['error', 'warn'] as const) {
    const original = console[method].bind(console);
    console[method] = (...args: unknown[]) => original(...args.map((arg) => redact(arg)));
  }
  if (process.env.NEXT_RUNTIME === 'nodejs') await import('@/config/env');
}

/** Uncaught errors with their request id. Monitoring (e.g. Sentry) would hook in here. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const { logger, requestId } = await import('@/lib/logger');
  logger.error('Request failed', {
    requestId: requestId((name) => request.headers[name]),
    // Without the query string, which can carry tokens.
    path: request.path.split('?')[0],
    route: context.routePath,
    type: context.routeType,
    error,
  });
};
