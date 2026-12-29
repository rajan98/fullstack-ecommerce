'use client';

/**
 * A dialog form for a server action. Named inputs in `children` are sent with `values`.
 * Usage: <ActionDialog trigger={<Button>Reject</Button>} title="Reject" action={rejectReturnAction} values={{ id }}>…
 */
import { useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { ActionResult } from '@/core/types';
import { safely } from '@/lib/safely';

export function ActionDialog<T>({
  trigger,
  title,
  description,
  action,
  values = {},
  toInput,
  submitLabel = 'Save',
  successMessage = 'Saved',
  destructive = false,
  children,
}: {
  trigger: ReactNode;
  title: string;
  description?: ReactNode;
  action: (input: unknown) => Promise<ActionResult<T>>;
  values?: Record<string, unknown>;
  /** Client components only: build the input from the form instead of one field per name. */
  toInput?: (data: FormData) => Record<string, unknown>;
  submitLabel?: string;
  successMessage?: string;
  destructive?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input = { ...values, ...(toInput ? toInput(data) : Object.fromEntries(data)) };
    start(async () => {
      const result = await safely(action(input));
      if (!result.ok) {
        setError(Object.values(result.fieldErrors ?? {})[0]?.[0] ?? result.error);
        return;
      }
      setOpen(false);
      toast.success(successMessage);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setError('');
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {children}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Close
              </Button>
            </DialogClose>
            <SubmitButton pending={pending} variant={destructive ? 'destructive' : 'default'}>
              {submitLabel}
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
