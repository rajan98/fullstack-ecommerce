import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PackingSlip } from '@/components/shared/documents/PackingSlip';
import { loadAdminOrder } from '@/modules/orders/admin-page';
import { activeShipment } from '@/modules/orders/notify';

export const metadata: Metadata = { title: 'Packing slip' };

async function Slip({ params }: Pick<PageProps<'/admin/orders/[id]/packing-slip'>, 'params'>) {
  const { order } = await loadAdminOrder(params);
  return <PackingSlip order={order} shipment={await activeShipment(order.id)} />;
}

export default function PackingSlipPage({ params }: PageProps<'/admin/orders/[id]/packing-slip'>) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Slip params={params} />
    </Suspense>
  );
}
