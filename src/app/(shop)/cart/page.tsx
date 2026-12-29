import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { CartPageContents } from '@/modules/cart/components/CartPageContents';
import { getCurrentCartView } from '@/modules/cart/identity';

export const metadata: Metadata = { title: 'Your cart', robots: { index: false } };

async function Cart() {
  return <CartPageContents cart={await getCurrentCartView()} />;
}

export default function CartPage() {
  return (
    <div className="space-y-6 py-6">
      <h1 className="text-3xl font-bold">Your cart</h1>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <Cart />
      </Suspense>
    </div>
  );
}
