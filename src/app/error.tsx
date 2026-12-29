'use client';

/** Branded error boundary for unexpected errors. */
import { useEffect } from 'react';
import { Logo } from '@/components/layout/Logo';
import { Button } from '@/components/ui/button';
import { config } from '@/config';
import { logger } from '@/lib/logger';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    logger.error('Page crashed', { error });
  }, [error]);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <Logo />
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-muted-foreground">
        Please try again. If it keeps happening, write to {config.contact.email}.
      </p>
      <Button onClick={() => retry()}>Try again</Button>
    </main>
  );
}
