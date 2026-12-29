'use client';

/** Refund an amount or specific units; every refund creates a credit note. */
import { useState } from 'react';
import { ActionDialog } from '@/components/shared/ActionDialog';
import { DialogInput, DialogTextarea } from '@/components/shared/DialogFields';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { formatMoney, fromMinor, toMinor } from '@/lib/money';
import { refundOrderAction } from '../../actions';

type Item = { id: string; name: string; quantity: number };

export function RefundDialog({
  orderId,
  refundable,
  items,
  needsUtr,
}: {
  orderId: string;
  refundable: number;
  items: Item[];
  needsUtr: boolean;
}) {
  const [byItems, setByItems] = useState(false);

  function toInput(data: FormData) {
    const selected = items.flatMap(({ id }) => {
      const quantity = Number(data.get(`qty:${id}`));
      return quantity > 0 ? [{ orderItemId: id, quantity }] : [];
    });
    return {
      amount: byItems ? undefined : toMinor(Number(data.get('amount'))),
      items: byItems ? selected : undefined,
      includeShipping: data.get('includeShipping') === 'on',
      reason: data.get('reason'),
      utr: data.get('utr') || undefined,
    };
  }

  return (
    <ActionDialog
      trigger={<Button variant="outline">Refund</Button>}
      title="Refund"
      description={`Up to ${formatMoney(refundable)} can be refunded.`}
      action={refundOrderAction}
      values={{ orderId }}
      toInput={toInput}
      submitLabel="Refund"
      successMessage="Refunded"
      destructive
    >
      <div className="flex gap-2" role="group" aria-label="Refund by">
        {[false, true].map((mode) => (
          <Button
            key={String(mode)}
            type="button"
            size="sm"
            variant={byItems === mode ? 'default' : 'outline'}
            aria-pressed={byItems === mode}
            onClick={() => setByItems(mode)}
          >
            {mode ? 'By item' : 'By amount'}
          </Button>
        ))}
      </div>
      {byItems ? (
        <div className="space-y-2">
          {items.map((item) => (
            <DialogInput
              key={item.id}
              label={`${item.name} (of ${item.quantity})`}
              name={`qty:${item.id}`}
              type="number"
              min={0}
              max={item.quantity}
              defaultValue={0}
            />
          ))}
          <div className="flex items-center gap-2">
            <Checkbox id="includeShipping" name="includeShipping" />
            <Label htmlFor="includeShipping" className="font-normal">
              Also refund shipping and fees
            </Label>
          </div>
        </div>
      ) : (
        <DialogInput
          label="Amount (₹)"
          name="amount"
          type="number"
          step="0.01"
          min="0.01"
          max={fromMinor(refundable)}
          defaultValue={fromMinor(refundable)}
          required
        />
      )}
      {needsUtr && (
        <DialogInput label="Bank transfer (UTR) reference" name="utr" required maxLength={50} />
      )}
      <DialogTextarea label="Reason" name="reason" required maxLength={200} />
    </ActionDialog>
  );
}
