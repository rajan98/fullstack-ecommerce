/** Tiny logger; JSON lines in production. Never pass secrets or personal data. Usage: logger.error('Payment failed', { orderId }) */

type Level = 'info' | 'warn' | 'error';

function log(level: Level, message: string, context: Record<string, unknown> = {}) {
  const details = Object.fromEntries(
    Object.entries(context).map(([key, value]) => [
      key,
      value instanceof Error ? { message: value.message, stack: value.stack } : value,
    ]),
  );
  if (process.env.NODE_ENV === 'production') {
    console[level](JSON.stringify({ level, message, ...details, time: new Date().toISOString() }));
  } else {
    console[level](`[${level}] ${message}`, Object.keys(details).length ? details : '');
  }
}

/** Structured logging for server code. */
export const logger = {
  info: (message: string, context?: Record<string, unknown>) => log('info', message, context),
  warn: (message: string, context?: Record<string, unknown>) => log('warn', message, context),
  error: (message: string, context?: Record<string, unknown>) => log('error', message, context),
};
