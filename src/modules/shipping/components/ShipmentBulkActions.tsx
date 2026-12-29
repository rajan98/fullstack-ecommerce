'use client';

/** Bulk actions for the shipments table. */
import { ActionButton } from '@/components/shared/ActionButton';
import { useSelection } from '@/components/shared/admin/selection';
import { Button } from '@/components/ui/button';
import { schedulePickupsAction } from '../actions';

export function ShipmentBulkActions() {
  const { selected } = useSelection();
  return (
    <>
      <ActionButton
        size="sm"
        action={schedulePickupsAction}
        input={{ shipmentIds: selected }}
        successMessage="Pickups requested"
      >
        Schedule pickup
      </ActionButton>
      <Button asChild size="sm" variant="outline">
        <a href={`/api/admin/shipments/label?ids=${selected.join(',')}`} target="_blank">
          Download labels
        </a>
      </Button>
    </>
  );
}
