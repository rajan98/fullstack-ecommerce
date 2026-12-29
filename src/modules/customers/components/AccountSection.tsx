/**
 * Title + Suspense boundary for one account page, so switching tabs shows the title instantly.
 * The async child reads the session and data.
 */
import { Suspense, type ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';

export function AccountSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <Suspense fallback={<Skeleton className="h-64" role="status" aria-label="Loading" />}>
        {children}
      </Suspense>
    </>
  );
}
