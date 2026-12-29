import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { LookupForm } from '@/modules/orders/components/LookupForm';

export const metadata: Metadata = { title: 'Track your order' };

async function Lookup({ searchParams }: Pick<PageProps<'/orders/lookup'>, 'searchParams'>) {
  const { order } = await searchParams;
  const orderNumber = typeof order === 'string' ? order.slice(0, 30) : '';
  return <LookupForm key={orderNumber} orderNumber={orderNumber} />;
}

export default function LookupPage({ searchParams }: PageProps<'/orders/lookup'>) {
  return (
    <div className="mx-auto max-w-sm space-y-6 py-10">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-bold">Track your order</h1>
        <p className="text-sm text-muted-foreground">
          Enter the order number from your confirmation email, and the email or mobile you used.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-48 w-full" />}>
        <Lookup searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
