'use client';

import { ActionButton } from '@/components/shared/ActionButton';
import { ActionDialog } from '@/components/shared/ActionDialog';
import { Button } from '@/components/ui/button';
import { deleteReviewAction, moderateReviewAction } from '../../actions';
import type { ReviewStatus } from '../../labels';

export function ReviewRowActions({ id, status }: { id: string; status: ReviewStatus }) {
  return (
    <div className="flex justify-end gap-2">
      {status !== 'approved' && (
        <ActionButton
          size="sm"
          action={moderateReviewAction}
          input={{ id, status: 'approved' }}
          successMessage="Review approved"
        >
          Approve
        </ActionButton>
      )}
      {status !== 'rejected' && (
        <ActionButton
          size="sm"
          variant="outline"
          action={moderateReviewAction}
          input={{ id, status: 'rejected' }}
          successMessage="Review rejected"
        >
          Reject
        </ActionButton>
      )}
      <ActionDialog
        trigger={
          <Button size="sm" variant="ghost">
            Delete
          </Button>
        }
        title="Delete this review?"
        description="It is removed for good. Reject it instead to keep a record."
        action={deleteReviewAction}
        values={{ id }}
        submitLabel="Delete"
        successMessage="Review deleted"
        destructive
      >
        {null}
      </ActionDialog>
    </div>
  );
}
