import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { isEnabled } from '@/config/features';
import { requireUser } from '@/modules/auth/session';
import { OrderDetail } from '@/modules/orders/components/OrderDetail';
import { findOrderByNumber } from '@/modules/orders/service';
import { ReviewLinks } from '@/modules/reviews/components/storefront/ReviewLinks';

export const metadata: Metadata = { title: 'Order' };

async function Order({ params }: Pick<PageProps<'/account/orders/[number]'>, 'params'>) {
  const user = await requireUser();
  const { number } = await params;
  const order = await findOrderByNumber(decodeURIComponent(number));
  if (!order || order.userId !== user.id) notFound();
  return (
    <>
      <OrderDetail order={order} />
      {isEnabled('reviews') && order.status === 'delivered' && (
        <ReviewLinks userId={user.id} orderId={order.id} />
      )}
    </>
  );
}

export default function OrderPage({ params }: PageProps<'/account/orders/[number]'>) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Order params={params} />
    </Suspense>
  );
}
