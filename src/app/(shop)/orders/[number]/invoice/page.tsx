import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { InvoiceDocument } from '@/components/shared/documents/InvoiceDocument';
import { Skeleton } from '@/components/ui/skeleton';
import { loadBuyerOrder } from '@/modules/orders/buyer-page';

export const metadata: Metadata = { title: 'Invoice', robots: { index: false } };

async function Invoice({ params }: Pick<PageProps<'/orders/[number]/invoice'>, 'params'>) {
  const order = await loadBuyerOrder(params);
  if (!order.invoiceNumber) notFound();
  return <InvoiceDocument order={order} />;
}

export default function InvoicePage({ params }: PageProps<'/orders/[number]/invoice'>) {
  return (
    <div className="py-6">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Invoice params={params} />
      </Suspense>
    </div>
  );
}
