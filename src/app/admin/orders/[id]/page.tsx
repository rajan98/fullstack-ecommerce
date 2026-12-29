import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense, type ReactNode } from 'react';
import { ActionButton } from '@/components/shared/ActionButton';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { StatusBadge } from '@/components/shared/admin/StatusBadge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { isEnabled } from '@/config/features';
import { addressLines } from '@/lib/address';
import { formatDateTime } from '@/lib/datetime';
import { formatMoney } from '@/lib/money';
import { priceSummary } from '@/lib/price-summary';
import { humanize } from '@/lib/utils';
import { hasRole } from '@/modules/auth/roles';
import { PriceDetails } from '@/modules/checkout/components/PriceDetails';
import { markCodPaidAction } from '@/modules/orders/actions';
import { loadAdminOrder } from '@/modules/orders/admin-page';
import { NoteForm } from '@/modules/orders/components/admin/NoteForm';
import { OrderActions } from '@/modules/orders/components/admin/OrderActions';
import { RefundDialog } from '@/modules/orders/components/admin/RefundDialog';
import { ShipmentPanel } from '@/modules/orders/components/admin/ShipmentPanel';
import { OrderTimeline } from '@/modules/orders/components/OrderTimeline';
import { owesRefund } from '@/modules/orders/fulfilment';
import { remainingLines } from '@/modules/orders/invoice';
import {
  ORDER_TONES,
  PAYMENT_TONES,
  paymentMethodLabel,
  statusLabel,
} from '@/modules/orders/labels';
import { getOrderRecords } from '@/modules/orders/queries';
import { nextActions } from '@/modules/orders/state';
import { listOrderReturns } from '@/modules/returns/service';

export const metadata: Metadata = { title: 'Order' };

export default function OrderPage({ params }: PageProps<'/admin/orders/[id]'>) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <OrderView params={params} />
    </Suspense>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-lg border p-4">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

async function OrderView({ params }: Pick<PageProps<'/admin/orders/[id]'>, 'params'>) {
  const { user, order } = await loadAdminOrder(params);
  const [{ payments, shipments, creditNotes, events }, returns] = await Promise.all([
    getOrderRecords(order.id),
    isEnabled('returns') ? listOrderReturns(order.id) : [],
  ]);
  const isAdmin = hasRole(user, ['admin']);
  const paid = payments.find((p) => p.status !== 'pending' && p.status !== 'failed');
  const refundable = paid ? paid.amount - paid.refundedAmount : 0;

  return (
    <>
      <PageHeader
        title={`Order ${order.orderNumber}`}
        description={`Placed ${formatDateTime(order.placedAt)}`}
        actions={
          <>
            <OrderActions
              orderId={order.id}
              next={nextActions(order.status)}
              refunds={owesRefund(order)}
            />
            {order.invoiceNumber && (
              <Button asChild variant="outline">
                <Link href={`/admin/orders/${order.id}/invoice`}>Invoice</Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href={`/admin/orders/${order.id}/packing-slip`}>Packing slip</Link>
            </Button>
          </>
        }
      />
      <div className="flex flex-wrap gap-2">
        <StatusBadge tone={ORDER_TONES[order.status]}>{statusLabel(order.status)}</StatusBadge>
        <StatusBadge tone={PAYMENT_TONES[order.paymentStatus]}>
          {paymentMethodLabel(order.paymentProvider)} · {statusLabel(order.paymentStatus)}
        </StatusBadge>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel title="Items">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>HSN</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">GST</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {order.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        {item.productName}
                        <span className="block text-muted-foreground">
                          {[item.color, item.size, item.sku].filter(Boolean).join(' · ')}
                        </span>
                      </TableCell>
                      <TableCell>{item.hsnCode ?? '—'}</TableCell>
                      <TableCell className="text-right">{item.quantity}</TableCell>
                      <TableCell className="text-right">{formatMoney(item.unitPrice)}</TableCell>
                      <TableCell className="text-right">
                        {formatMoney(item.taxAmount)}
                        <span className="block text-muted-foreground">
                          {item.taxRateBps / 100}%
                        </span>
                      </TableCell>
                      <TableCell className="text-right">{formatMoney(item.lineTotal)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="ml-auto max-w-sm">
              <PriceDetails summary={priceSummary(order)} />
            </div>
          </Panel>

          <Panel title="Payment">
            <ul className="space-y-1 text-sm">
              {payments.map((p) => (
                <li key={p.id}>
                  {paymentMethodLabel(p.provider)} · {formatMoney(p.amount)} · {humanize(p.status)}
                  {p.refundedAmount > 0 && ` · refunded ${formatMoney(p.refundedAmount)}`}
                  {p.providerPaymentId && (
                    <span className="block font-mono text-muted-foreground">
                      {p.providerPaymentId}
                    </span>
                  )}
                </li>
              ))}
              {creditNotes.map((note) => (
                <li key={note.id}>
                  <Link
                    href={`/admin/orders/${order.id}/credit-notes/${note.id}`}
                    className="underline"
                  >
                    Credit note {note.number}
                  </Link>{' '}
                  · {formatMoney(note.amount)}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              {order.paymentProvider === 'cod' &&
                order.paymentStatus === 'pending' &&
                order.status !== 'cancelled' && (
                  <ActionButton
                    action={markCodPaidAction}
                    input={{ orderId: order.id }}
                    successMessage="Marked as paid"
                    variant="outline"
                  >
                    Mark cash collected
                  </ActionButton>
                )}
              {isAdmin && refundable > 0 && order.total > 0 && (
                <RefundDialog
                  orderId={order.id}
                  refundable={refundable}
                  needsUtr={order.paymentProvider === 'cod'}
                  items={remainingLines(
                    order,
                    creditNotes.flatMap((n) => n.lines),
                  )
                    .filter((l) => order.items.some((i) => i.id === l.key))
                    .filter((l) => l.unitsLeft > 0 && l.lineTotal > 0)
                    .map((l) => ({ id: l.key, name: l.description, quantity: l.unitsLeft }))}
                />
              )}
            </div>
          </Panel>

          <Panel title="Shipment">
            <ShipmentPanel
              orderId={order.id}
              shipments={shipments}
              canShip={['confirmed', 'processing', 'shipped'].includes(order.status)}
            />
          </Panel>

          {returns.length > 0 && (
            <Panel title="Returns and exchanges">
              <ul className="space-y-1 text-sm">
                {returns.map((r) => (
                  <li key={r.id}>
                    <Link href={`/admin/returns/${r.id}`} className="underline">
                      {humanize(r.type)} · {humanize(r.status)}
                    </Link>{' '}
                    · {r.items.map((i) => `${i.quantity} × ${i.orderItem.productName}`).join(', ')}
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel title="Timeline">
            <OrderTimeline events={events} showActors />
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Customer">
            <p className="text-sm break-words">
              {order.email}
              <br />
              {order.phone}
              {order.customerGstin && <span className="block">GSTIN {order.customerGstin}</span>}
            </p>
            {isAdmin && order.userId && (
              <Link href={`/admin/customers/${order.userId}`} className="text-sm underline">
                View account
              </Link>
            )}
            {order.customerNote && <p className="text-sm">Note: {order.customerNote}</p>}
          </Panel>
          {(
            [
              ['Ship to', order.shippingAddress],
              ['Bill to', order.billingAddress],
            ] as const
          ).map(([title, address]) => (
            <Panel key={title} title={title}>
              <address className="text-sm not-italic">
                {addressLines(address).map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </address>
            </Panel>
          ))}
          <Panel title="Notes">
            <NoteForm orderId={order.id} />
          </Panel>
        </div>
      </div>
    </>
  );
}
