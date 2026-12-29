'use client';

/**
 * Courier and tracking for an order. Manual shipping: staff type the details; Shiprocket (P08)
 * adds its actions here.
 */
import { ActionDialog } from '@/components/shared/ActionDialog';
import { DialogInput } from '@/components/shared/DialogFields';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/lib/datetime';
import { addTrackingAction } from '../../actions';

type Shipment = {
  id: string;
  carrier: string;
  awb: string;
  trackingUrl: string | null;
  status: string;
  shippedAt: Date | null;
  deliveredAt: Date | null;
};

export function ShipmentPanel({
  orderId,
  shipments,
  canShip,
}: {
  orderId: string;
  shipments: Shipment[];
  canShip: boolean;
}) {
  const current = shipments.find((s) => s.status !== 'cancelled');
  return (
    <div className="space-y-3 text-sm">
      {current ? (
        <p>
          {current.carrier} · <span className="font-mono">{current.awb}</span>
          {current.trackingUrl && (
            <>
              {' · '}
              <a href={current.trackingUrl} target="_blank" rel="noreferrer" className="underline">
                Track
              </a>
            </>
          )}
          <span className="block text-muted-foreground">
            {current.deliveredAt
              ? `Delivered ${formatDateTime(current.deliveredAt)}`
              : current.shippedAt && `Shipped ${formatDateTime(current.shippedAt)}`}
          </span>
        </p>
      ) : (
        <p className="text-muted-foreground">Not shipped yet.</p>
      )}
      {canShip && (
        <ActionDialog
          trigger={
            <Button variant={current ? 'outline' : 'default'}>
              {current ? 'Edit tracking' : 'Add tracking'}
            </Button>
          }
          title={current ? 'Edit tracking' : 'Ship this order'}
          description={current ? undefined : 'The order moves to shipped and the buyer is emailed.'}
          action={addTrackingAction}
          values={{ orderId }}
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
  );
}
