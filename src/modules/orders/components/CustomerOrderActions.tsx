'use client';

/** Buyer actions on their order: cancel before packing, buy again. */
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { ActionDialog } from '@/components/shared/ActionDialog';
import { Button } from '@/components/ui/button';
import { safely } from '@/lib/safely';
import { cancelMyOrderAction, reorderAction } from '../actions';

export function CancelOrderButton({ orderNumber }: { orderNumber: string }) {
  return (
    <ActionDialog
      trigger={<Button variant="outline">Cancel order</Button>}
      title="Cancel this order?"
      description="If you already paid, the full amount is refunded."
      action={cancelMyOrderAction}
      values={{ orderNumber }}
      submitLabel="Cancel order"
      successMessage="Your order was cancelled"
      destructive
    >
      {null}
    </ActionDialog>
  );
}

export function ReorderButton({ orderNumber }: { orderNumber: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();

  function reorder() {
    start(async () => {
      const result = await safely(reorderAction({ orderNumber }));
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const { added, skipped } = result.data;
      if (skipped.length > 0) toast.warning(`Not available now: ${skipped.join(', ')}`);
      if (added > 0) {
        toast.success('Added to your cart');
        router.push('/cart');
      }
    });
  }

  return (
    <Button variant="outline" onClick={reorder} disabled={pending}>
      Buy again
    </Button>
  );
}
