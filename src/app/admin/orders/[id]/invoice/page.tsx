import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { InvoiceDocument } from '@/components/shared/documents/InvoiceDocument';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { loadAdminOrder } from '@/modules/orders/admin-page';

export const metadata: Metadata = { title: 'Invoice' };

async function Invoice({ params }: Pick<PageProps<'/admin/orders/[id]/invoice'>, 'params'>) {
  const { order } = await loadAdminOrder(params);
  if (!order.invoiceNumber) notFound();
  return <InvoiceDocument order={order} />;
}

export default function InvoicePage({ params }: PageProps<'/admin/orders/[id]/invoice'>) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Invoice params={params} />
    </Suspense>
  );
}
