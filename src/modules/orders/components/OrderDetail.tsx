/** A buyer's view of one order, on the account page and for guests. */
import Link from 'next/link';
import { getStorage } from '@/adapters/storage';
import { StatusBadge } from '@/components/shared/admin/StatusBadge';
import { Button } from '@/components/ui/button';
import { isEnabled } from '@/config/features';
import { addressLines } from '@/lib/address';
import { formatDate, formatDateTime, formatDayMonth, addDaysInTz } from '@/lib/datetime';
import { formatMoney } from '@/lib/money';
import { priceSummary } from '@/lib/price-summary';
import { humanize } from '@/lib/utils';
import { OrderItemList } from '@/modules/checkout/components/OrderItemList';
import { PriceDetails } from '@/modules/checkout/components/PriceDetails';
import { getReturnOptions, listOrderReturns } from '@/modules/returns/service';
import { canCustomerCancel } from '../fulfilment';
import { ORDER_TONES, paymentMethodLabel, statusLabel } from '../labels';
import { getOrderRecords } from '../queries';
import type { OrderWithItems } from '../service';
import { CancelOrderButton, ReorderButton } from './CustomerOrderActions';
import { OrderTimeline } from './OrderTimeline';

export async function OrderDetail({ order }: { order: OrderWithItems }) {
  const [{ shipments, creditNotes, events }, returnOptions, returns] = await Promise.all([
    getOrderRecords(order.id),
    getReturnOptions(order),
    isEnabled('returns') ? listOrderReturns(order.id) : [],
  ]);
  const shipment = shipments.find((s) => s.status !== 'cancelled');
  const { etaDays, label } = order.shippingMethod;
  const path = `/orders/${order.orderNumber}`;

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">Order {order.orderNumber}</h1>
          <StatusBadge tone={ORDER_TONES[order.status]}>{statusLabel(order.status)}</StatusBadge>
        </div>
        <p className="text-sm text-muted-foreground">
          Placed {formatDateTime(order.placedAt)} · {paymentMethodLabel(order.paymentProvider)}
          {order.paymentProvider !== 'exchange' && ` · ${statusLabel(order.paymentStatus)}`}
        </p>
        <div className="flex flex-wrap gap-2 print:hidden">
          {order.status === 'pending_payment' && (
            <Button asChild>
              <Link href={`/checkout/success?order=${order.orderNumber}`}>Complete payment</Link>
            </Button>
          )}
          {returnOptions.items.length > 0 && (
            <Button asChild>
              <Link href={`${path}/return`}>
                {returnOptions.items.some((i) => i.exchanges.length > 0)
                  ? 'Return or exchange'
                  : 'Return items'}
              </Link>
            </Button>
          )}
          {order.invoiceNumber && (
            <Button asChild variant="outline">
              <Link href={`${path}/invoice`}>Invoice</Link>
            </Button>
          )}
          <ReorderButton orderNumber={order.orderNumber} />
          {canCustomerCancel(order) && <CancelOrderButton orderNumber={order.orderNumber} />}
        </div>
        {returnOptions.items.length > 0 && returnOptions.deadline && (
          <p className="text-sm text-muted-foreground">
            Returns are open until {formatDate(new Date(returnOptions.deadline.getTime() - 1))}.
          </p>
        )}
      </header>

      {shipment && (
        <section className="rounded-lg border p-4 text-sm">
          <h2 className="font-semibold">Tracking</h2>
          <p>
            {shipment.carrier} · <span className="font-mono">{shipment.awb}</span>
            {shipment.trackingUrl && (
              <>
                {' · '}
                <a
                  href={shipment.trackingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  Track parcel
                </a>
              </>
            )}
          </p>
          {order.status === 'shipped' && etaDays && (
            <p>Expected by {formatDayMonth(addDaysInTz(order.placedAt, etaDays))}</p>
          )}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-6">
          <section className="rounded-lg border p-4">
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
          </section>

          {(returns.length > 0 || creditNotes.length > 0) && (
            <section className="space-y-2 rounded-lg border p-4 text-sm">
              <h2 className="font-semibold">Returns and refunds</h2>
              <ul className="space-y-1">
                {returns.map((r) => (
                  <li key={r.id}>
                    {humanize(r.type)} · {humanize(r.status)} ·{' '}
                    {r.items.map((i) => `${i.quantity} × ${i.orderItem.productName}`).join(', ')}
                  </li>
                ))}
                {creditNotes.map((note) => (
                  <li key={note.id}>
                    {formatMoney(note.amount)} refunded ·{' '}
                    <Link href={`${path}/credit-notes/${note.id}`} className="underline">
                      Credit note {note.number}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="space-y-3 rounded-lg border p-4">
            <h2 className="font-semibold">Updates</h2>
            <OrderTimeline events={events.filter((e) => e.type !== 'note' && e.type !== 'email')} />
          </section>
        </div>

        <aside className="space-y-4">
          <section className="space-y-3 rounded-lg border p-4">
            <h2 className="font-semibold">Price details</h2>
            <PriceDetails summary={priceSummary(order)} />
          </section>
          <section className="space-y-1 rounded-lg border p-4 text-sm">
            <h2 className="font-semibold">Delivery · {label}</h2>
            <address className="not-italic">
              {addressLines(order.shippingAddress).map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </address>
          </section>
        </aside>
      </div>
    </div>
  );
}
