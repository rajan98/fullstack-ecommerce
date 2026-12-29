/**
 * Tiny logger; JSON lines in production with UTC and store-local times. Database errors are
 * redacted. Never pass secrets or personal data. Usage: logger.error('Payment failed', { orderId })
 */
import { formatLocalDateTime } from './datetime';
import { redact } from './redact';

type Level = 'info' | 'warn' | 'error';

function log(level: Level, message: string, context: Record<string, unknown> = {}) {
  const details = Object.fromEntries(
    Object.entries(context).map(([key, raw]) => {
      const value = redact(raw, 1);
      return [key, value instanceof Error ? { message: value.message, stack: value.stack } : value];
    }),
  );
  if (process.env.NODE_ENV === 'production') {
    const now = new Date();
    const time = { time: now.toISOString(), localTime: formatLocalDateTime(now) };
    console[level](JSON.stringify({ level, message, ...details, ...time }));
  } else {
    console[level](`[${level}] ${message}`, Object.keys(details).length ? details : '');
  }
}

/** The platform's request id (or a new one), to tie a report to the logs. */
export function requestId(header: (name: string) => string | string[] | null | undefined): string {
  const found = [header('x-request-id'), header('x-vercel-id')].flat().find(Boolean);
  return found
    ? String(found)
        .replace(/[^\w:-]/g, '')
        .slice(0, 100)
    : crypto.randomUUID();
}

/** Structured logging for server code. */
export const logger = {
  info: (message: string, context?: Record<string, unknown>) => log('info', message, context),
  warn: (message: string, context?: Record<string, unknown>) => log('warn', message, context),
  error: (message: string, context?: Record<string, unknown>) => log('error', message, context),
};
