/**
 * Courier and tracking of an order. With a courier service staff book, schedule pickup, print the
 * label or cancel; they can always record a parcel they sent themselves.
 */
import { getShipping } from '@/adapters/shipping';
import { ActionButton } from '@/components/shared/ActionButton';
import { ActionDialog } from '@/components/shared/ActionDialog';
import { StatusBadge } from '@/components/shared/admin/StatusBadge';
import { DialogInput, DialogSelect } from '@/components/shared/DialogFields';
import { Button } from '@/components/ui/button';
import type { RateQuote, ShipmentStatus } from '@/core/ports/shipping';
import { formatDate, formatDateTime } from '@/lib/datetime';
import { logger } from '@/lib/logger';
import { formatMoney } from '@/lib/money';
import {
  bookShipmentAction,
  cancelShipmentAction,
  schedulePickupsAction,
} from '@/modules/shipping/actions';
import {
  canCancelShipment,
  canSchedulePickup,
  getShipmentQuotes,
  type Shipment,
} from '@/modules/shipping/shipments';
import { SHIPMENT_LABELS, SHIPMENT_TONES } from '@/modules/shipping/status';
import { addTrackingAction } from '../../actions';
import type { OrderWithItems } from '../../service';

async function quotesFor(orderId: string) {
  try {
    return { quotes: await getShipmentQuotes(orderId), error: null };
  } catch (error) {
    logger.error('Courier quotes failed', { orderId, error });
    return {
      quotes: [] as RateQuote[],
      error: error instanceof Error ? error.message : 'Unexpected error',
    };
  }
}

const quoteLabel = (q: RateQuote) =>
  [q.courierName, formatMoney(q.amount), q.etaDays && `${q.etaDays} days`]
    .filter(Boolean)
    .join(' · ');

export async function ShipmentPanel({
  order,
  shipments,
}: {
  order: Pick<OrderWithItems, 'id' | 'status' | 'shippingMethod'>;
  shipments: Shipment[];
}) {
  const automated = getShipping().automated;
  const current = shipments.find((s) => s.status !== 'cancelled');
  const booked = current && current.provider !== 'manual' ? current : null;
  const open = order.status === 'confirmed' || order.status === 'processing';
  const canType = (open || order.status === 'shipped') && !booked;
  const booking = automated && open && !current ? await quotesFor(order.id) : null;
  const status = booked?.status as ShipmentStatus | undefined;

  return (
    <div className="space-y-3 text-sm">
      {current ? (
        <div className="space-y-1">
          <p>
            {current.carrier} · <span className="font-mono">{current.awb}</span>
            {current.trackingUrl && (
              <>
                {' · '}
                <a
                  href={current.trackingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  Track
                </a>
              </>
            )}
          </p>
          {status && (
            <StatusBadge tone={SHIPMENT_TONES[status]}>{SHIPMENT_LABELS[status]}</StatusBadge>
          )}
          {(current.shippedAt || current.pickupScheduledAt) && (
            <p className="text-muted-foreground">
              {current.deliveredAt
                ? `Delivered ${formatDateTime(current.deliveredAt)}`
                : current.shippedAt
                  ? `Shipped ${formatDateTime(current.shippedAt)}`
                  : `Pickup on ${formatDate(current.pickupScheduledAt!)}`}
            </p>
          )}
        </div>
      ) : (
        <p className="text-muted-foreground">Not shipped yet.</p>
      )}

      {booked && booked.trackingEvents.length > 0 && (
        <ol className="space-y-1 border-l pl-3">
          {booked.trackingEvents
            .slice(-8)
            .reverse()
            .map((event) => (
              <li key={`${event.at}${event.message}`}>
                {event.message}
                <span className="block text-muted-foreground">
                  {[formatDateTime(event.at), event.location].filter(Boolean).join(' · ')}
                </span>
              </li>
            ))}
        </ol>
      )}

      {booking?.error && (
        <p role="alert" className="text-destructive">
          Couriers unavailable: {booking.error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {booking && (
          <ActionDialog
            trigger={<Button>Create shipment</Button>}
            title="Book a courier"
            description="The courier charges your wallet. The buyer is emailed when the parcel is picked up."
            action={bookShipmentAction}
            values={{ orderId: order.id }}
            submitLabel="Book"
            successMessage="Courier booked"
          >
            <DialogSelect
              label="Courier"
              name="courierId"
              defaultValue={
                booking.quotes.some((q) => q.courierId === order.shippingMethod.id)
                  ? order.shippingMethod.id
                  : ''
              }
              options={[
                { value: '', label: 'Pick automatically' },
                ...booking.quotes.map((q) => ({ value: q.courierId, label: quoteLabel(q) })),
              ]}
            />
          </ActionDialog>
        )}
        {booked && automated && canSchedulePickup(booked) && (
          <ActionButton
            action={schedulePickupsAction}
            input={{ shipmentIds: [booked.id] }}
            successMessage="Pickup requested"
          >
            Schedule pickup
          </ActionButton>
        )}
        {booked && automated && (
          <Button asChild variant="outline">
            <a href={`/api/admin/shipments/label?ids=${booked.id}`} target="_blank">
              Label
            </a>
          </Button>
        )}
        {booked && automated && canCancelShipment(booked) && (
          <ActionDialog
            trigger={<Button variant="outline">Cancel shipment</Button>}
            title="Cancel this booking?"
            description="The order stays open, so you can book another courier."
            action={cancelShipmentAction}
            values={{ shipmentId: booked.id }}
            submitLabel="Cancel booking"
            successMessage="Booking cancelled"
            destructive
          >
            {null}
          </ActionDialog>
        )}
        {canType && (
          <ActionDialog
            trigger={
              <Button variant={current || automated ? 'outline' : 'default'}>
                {current ? 'Edit tracking' : 'Add tracking'}
              </Button>
            }
            title={current ? 'Edit tracking' : 'Ship this order'}
            description={
              current ? undefined : 'The order moves to shipped and the buyer is emailed.'
            }
            action={addTrackingAction}
            values={{ orderId: order.id }}
            submitLabel={current ? 'Save' : 'Mark shipped'}
          >
            <DialogInput label="Courier" name="carrier" required defaultValue={current?.carrier} />
            <DialogInput
              label="Tracking number (AWB)"
              name="trackingNumber"
              required
              defaultValue={current?.awb}
            />
            <DialogInput
              label="Tracking link (optional)"
              name="trackingUrl"
              type="url"
              defaultValue={current?.trackingUrl ?? ''}
            />
          </ActionDialog>
        )}
      </div>
    </div>
  );
}
