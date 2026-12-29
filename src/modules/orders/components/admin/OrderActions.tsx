'use client';

/** Buttons for the next steps of an order; the server checks each move again. */
import { ActionButton } from '@/components/shared/ActionButton';
import { ActionDialog } from '@/components/shared/ActionDialog';
import { DialogTextarea } from '@/components/shared/DialogFields';
import { Button } from '@/components/ui/button';
import { adminCancelOrderAction, markDeliveredAction, startProcessingAction } from '../../actions';
import type { OrderStatus } from '../../state';

export function OrderActions({
  orderId,
  next,
  refunds,
}: {
  orderId: string;
  next: readonly OrderStatus[];
  /** Cancelling refunds the buyer. */
  refunds: boolean;
}) {
  return (
    <>
      {next.includes('processing') && (
        <ActionButton
          action={startProcessingAction}
          input={{ orderId }}
          successMessage="Marked as processing"
        >
          Start processing
        </ActionButton>
      )}
      {next.includes('delivered') && (
        <ActionButton
          action={markDeliveredAction}
          input={{ orderId }}
          successMessage="Marked as delivered"
        >
          Mark delivered
        </ActionButton>
      )}
      {next.includes('cancelled') && (
        <ActionDialog
          trigger={<Button variant="outline">Cancel order</Button>}
          title="Cancel this order?"
          description={
            refunds
              ? 'The items go back into stock and the buyer is refunded in full.'
              : 'The items go back into stock.'
          }
          action={adminCancelOrderAction}
          values={{ orderId }}
          submitLabel="Cancel order"
          successMessage="Order cancelled"
          destructive
        >
          <DialogTextarea label="Reason" name="reason" required maxLength={200} />
        </ActionDialog>
      )}
    </>
  );
}
