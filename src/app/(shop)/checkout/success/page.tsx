import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { getStorage } from '@/adapters/storage';
import type { RazorpayClientPayload } from '@/adapters/payment/razorpay';
import { EmptyState } from '@/components/shared/storefront/EmptyState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { isEnabled } from '@/config/features';
import { addressLines } from '@/lib/address';
import { addDaysInTz, formatDateTime, formatDayMonth } from '@/lib/datetime';
import { formatMoney } from '@/lib/money';
import { priceSummary } from '@/lib/price-summary';
import { TrackPurchase } from '@/modules/analytics/TrackPurchase';
import { OrderItemList } from '@/modules/checkout/components/OrderItemList';
import { PriceDetails } from '@/modules/checkout/components/PriceDetails';
import { RazorpayCheckout } from '@/modules/checkout/components/RazorpayCheckout';
import { canViewOrder } from '@/modules/orders/access';
import { findOrderByNumber, getLatestPayment, type OrderWithItems } from '@/modules/orders/service';

export const metadata: Metadata = { title: 'Your order', robots: { index: false } };

type Props = { searchParams: Promise<{ order?: string; pay?: string }> };

function heading(order: OrderWithItems) {
  if (order.status === 'pending_payment') return 'Complete your payment';
  if (order.status === 'cancelled') return 'This order was cancelled';
  return 'Thank you, your order is confirmed';
}

async function Status({ order, autoPay }: { order: OrderWithItems; autoPay: boolean }) {
  if (order.status === 'pending_payment') {
    const payment = await getLatestPayment(order.id);
    return (
      <div className="space-y-3">
        {order.expiresAt && <p>Your items are reserved until {formatDateTime(order.expiresAt)}.</p>}
        {payment?.provider === 'razorpay' && payment.raw ? (
          <RazorpayCheckout
            key={order.orderNumber}
            orderNumber={order.orderNumber}
            payload={payment.raw as RazorpayClientPayload}
            autoOpen={autoPay}
          />
        ) : null}
      </div>
    );
  }
  if (order.status === 'cancelled') {
    return (
      <div className="space-y-3">
        {order.paymentStatus === 'paid' && (
          <p>We received your payment after the order was cancelled and will refund it.</p>
        )}
        <Button asChild>
          <Link href="/cart">Back to cart</Link>
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-1">
      <p>
        {order.paymentProvider === 'cod'
          ? `Please keep ${formatMoney(order.total)} ready to pay on delivery.`
          : `We received your payment of ${formatMoney(order.total)}.`}
      </p>
      <p className="text-muted-foreground">A confirmation is on its way to {order.email}.</p>
    </div>
  );
}

async function Order({ searchParams }: Props) {
  const { order: number, pay } = await searchParams;
  const order = number ? await findOrderByNumber(number) : null;
  if (!order || !(await canViewOrder(order))) {
    return (
      <EmptyState
        title="We couldn’t find that order"
        description="Sign in with the account you ordered with to see it."
        action={
          <Button asChild>
            <Link href="/sign-in">Sign in</Link>
          </Button>
        }
      />
    );
  }

  const { etaDays, label } = order.shippingMethod;
  return (
    <div className="space-y-8">
      {isEnabled('analytics') && !['pending_payment', 'cancelled'].includes(order.status) && (
        <TrackPurchase orderNumber={order.orderNumber} total={order.total} />
      )}
      <header className="space-y-3 text-center">
        <h1 className="text-3xl font-bold">{heading(order)}</h1>
        <p className="text-muted-foreground">
          Order {order.orderNumber} · {formatDateTime(order.placedAt)}
          {order.invoiceNumber && ` · Invoice ${order.invoiceNumber}`}
        </p>
        <Status order={order} autoPay={pay === '1'} />
      </header>

      <div className="grid gap-6 md:grid-cols-[1fr_20rem]">
        <section className="space-y-4 rounded-lg border p-4">
          <h2 className="font-semibold">Items</h2>
          <OrderItemList
            items={order.items.map((item) => ({
              id: item.id,
              name: item.productName,
              details: [item.color, item.size].filter(Boolean).join(' · '),
              quantity: item.quantity,
              amount: item.unitPrice * item.quantity,
              imageUrl: item.imageKey ? getStorage().getPublicUrl(item.imageKey) : null,
            }))}
          />
          <h2 className="font-semibold">Delivery</h2>
          <address className="text-sm not-italic">
            {addressLines(order.shippingAddress).map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </address>
          <p className="text-sm">
            {label}
            {etaDays &&
              order.status !== 'cancelled' &&
              ` · arrives by ${formatDayMonth(addDaysInTz(order.placedAt, etaDays))}`}
          </p>
        </section>

        <aside className="h-fit space-y-4 rounded-lg border p-4">
          <h2 className="font-semibold">Price details</h2>
          <PriceDetails summary={priceSummary(order)} />
          <Button asChild variant="outline" className="w-full">
            <Link href="/products">Continue shopping</Link>
          </Button>
        </aside>
      </div>
    </div>
  );
}

export default function OrderPage(props: Props) {
  return (
    <div className="py-6">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Order {...props} />
      </Suspense>
    </div>
  );
}
