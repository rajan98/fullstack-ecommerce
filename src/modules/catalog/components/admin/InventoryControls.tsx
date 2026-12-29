'use client';

/** "Adjust stock" dialog and the URL-driven stock history side panel. */
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { FormInput, FormNumberInput } from '@/components/shared/forms/FormInput';
import { FormSelect } from '@/components/shared/forms/FormSelect';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useActionForm } from '@/hooks/useActionForm';
import { adjustStockAction } from '../../actions';
import { adjustStockSchema } from '../../schemas';

export function AdjustStockButton({ variantId, label }: { variantId: string; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label={`Adjust stock of ${label}`}>
          Adjust
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adjust stock</DialogTitle>
          <DialogDescription>{label}</DialogDescription>
        </DialogHeader>
        <AdjustStockForm variantId={variantId} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function AdjustStockForm({ variantId, onDone }: { variantId: string; onDone: () => void }) {
  const { form, submit, pending } = useActionForm({
    schema: adjustStockSchema,
    defaultValues: { variantId, delta: undefined, reason: 'restock', note: '' },
    action: adjustStockAction,
    successMessage: 'Stock updated',
    onSuccess: onDone,
  });

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <FormNumberInput
        control={form.control}
        name="delta"
        label="Change"
        description="Use a negative number to remove stock."
      />
      <FormSelect
        control={form.control}
        name="reason"
        label="Reason"
        options={[
          { value: 'restock', label: 'Restock' },
          { value: 'adjustment', label: 'Correction (count, damage, loss)' },
          { value: 'return', label: 'Customer return' },
        ]}
      />
      <FormInput control={form.control} name="note" label="Note (optional)" />
      <SubmitButton pending={pending}>Save</SubmitButton>
    </form>
  );
}

export function StockHistorySheet({
  title,
  closeHref,
  children,
}: {
  title: string;
  closeHref: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <Sheet open onOpenChange={(open) => !open && router.push(closeHref, { scroll: false })}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        <div className="space-y-4 px-4 pb-4">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
