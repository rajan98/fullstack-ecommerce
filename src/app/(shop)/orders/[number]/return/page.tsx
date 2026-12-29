import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { getStorage } from '@/adapters/storage';
import { EmptyState } from '@/components/shared/storefront/EmptyState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { config } from '@/config';
import { requireFeature } from '@/config/features';
import { loadBuyerOrder } from '@/modules/orders/buyer-page';
import { ReturnRequestForm } from '@/modules/returns/components/ReturnRequestForm';
import { getReturnOptions } from '@/modules/returns/service';

export const metadata: Metadata = { title: 'Return or exchange', robots: { index: false } };

async function Request({ params }: Pick<PageProps<'/orders/[number]/return'>, 'params'>) {
  requireFeature('returns');
  const order = await loadBuyerOrder(params);
  const { items } = await getReturnOptions(order);
  if (items.length === 0) {
    return (
      <EmptyState
        title="Nothing can be returned"
        description="The return window has closed, or these items are already in a request."
        action={
          <Button asChild>
            <Link href={`/orders/${order.orderNumber}`}>Back to the order</Link>
          </Button>
        }
      />
    );
  }
  const { reasons, allowExchange } = config.featureOptions.returns;
  return (
    <ReturnRequestForm
      orderNumber={order.orderNumber}
      items={items.map((item) => ({
        ...item,
        imageUrl: item.imageKey ? getStorage().getPublicUrl(item.imageKey) : null,
      }))}
      reasons={reasons}
      allowExchange={allowExchange}
    />
  );
}

export default function ReturnPage({ params }: PageProps<'/orders/[number]/return'>) {
  return (
    <div className="mx-auto max-w-2xl space-y-6 py-6">
      <h1 className="text-2xl font-bold">Return or exchange</h1>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Request params={params} />
      </Suspense>
    </div>
  );
}
