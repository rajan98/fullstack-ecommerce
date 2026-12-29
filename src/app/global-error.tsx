'use client';

/** Last-resort boundary when the root layout itself fails (replaces <html>). */
import { useEffect } from 'react';
import { config } from '@/config';
import { logger } from '@/lib/logger';
import './globals.css';

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    logger.error('Page crashed', { error });
  }, [error]);

  return (
    <html lang={config.localization.locale}>
      <body className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
        <title>{config.site.name}</title>
        <h1 className="text-2xl font-semibold">{config.site.name} is having trouble</h1>
        <p>Please try again in a moment.</p>
        <button type="button" onClick={() => retry()} className="rounded-md border px-4 py-2">
          Try again
        </button>
      </body>
    </html>
  );
}
