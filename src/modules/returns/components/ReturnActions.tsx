'use client';

/** Next steps for a return or exchange; refunds are admin only (checked on the server). */
import { ActionButton } from '@/components/shared/ActionButton';
import { ActionDialog } from '@/components/shared/ActionDialog';
import { DialogInput, DialogTextarea } from '@/components/shared/DialogFields';
import { Button } from '@/components/ui/button';
import {
  approveReturnAction,
  closeReturnAction,
  completeExchangeAction,
  receiveReturnAction,
  refundReturnAction,
  rejectReturnAction,
  schedulePickupAction,
} from '../actions';
import type { ReturnStatus } from '../state';

export function ReturnActions({
  id,
  next,
  isAdmin,
  needsUtr,
}: {
  id: string;
  next: ReturnStatus[];
  isAdmin: boolean;
  needsUtr: boolean;
}) {
  return (
    <>
      {next.includes('approved') && (
        <ActionButton action={approveReturnAction} input={{ id }} successMessage="Approved">
          Approve
        </ActionButton>
      )}
      {next.includes('rejected') && (
        <ActionDialog
          trigger={<Button variant="outline">Reject</Button>}
          title="Reject this request?"
          description="The buyer sees your note."
          action={rejectReturnAction}
          values={{ id }}
          submitLabel="Reject"
          successMessage="Rejected"
          destructive
        >
          <DialogTextarea label="Note to the buyer" name="note" required maxLength={300} />
        </ActionDialog>
      )}
      {next.includes('pickup_scheduled') && (
        <ActionButton
          action={schedulePickupAction}
          input={{ id }}
          successMessage="Pickup scheduled"
          variant="outline"
        >
          Pickup scheduled
        </ActionButton>
      )}
      {next.includes('received') && (
        <ActionButton action={receiveReturnAction} input={{ id }} successMessage="Restocked">
          Mark received
        </ActionButton>
      )}
      {next.includes('refunded') && isAdmin && (
        <ActionDialog
          trigger={<Button>Refund</Button>}
          title="Refund the returned items?"
          description="Creates a credit note. Shipping is not refunded."
          action={refundReturnAction}
          values={{ id }}
          submitLabel="Refund"
          successMessage="Refunded"
        >
          {needsUtr ? (
            <DialogInput label="Bank transfer (UTR) reference" name="utr" required />
          ) : (
            <p className="text-sm">The money goes back to the original payment method.</p>
          )}
        </ActionDialog>
      )}
      {next.includes('exchanged') && (
        <ActionButton
          action={completeExchangeAction}
          input={{ id }}
          successMessage="Replacement order created"
        >
          Send replacement
        </ActionButton>
      )}
      {next.includes('closed') && (
        <ActionButton
          action={closeReturnAction}
          input={{ id }}
          successMessage="Closed"
          variant="outline"
        >
          Close
        </ActionButton>
      )}
    </>
  );
}
