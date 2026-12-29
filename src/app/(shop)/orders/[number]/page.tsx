import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { loadBuyerOrder } from '@/modules/orders/buyer-page';
import { OrderDetail } from '@/modules/orders/components/OrderDetail';

export const metadata: Metadata = { title: 'Your order', robots: { index: false } };

async function Order({ params }: Pick<PageProps<'/orders/[number]'>, 'params'>) {
  return <OrderDetail order={await loadBuyerOrder(params)} />;
}

export default function OrderPage({ params }: PageProps<'/orders/[number]'>) {
  return (
    <div className="py-6">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Order params={params} />
      </Suspense>
    </div>
  );
}
