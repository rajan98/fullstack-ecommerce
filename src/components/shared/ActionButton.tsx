'use client';

/**
 * A button that runs a server action and reports errors.
 * Usage: <ActionButton action={closeReturnAction} input={{ id }}>Close</ActionButton>
 */
import { Loader2 } from 'lucide-react';
import { useTransition, type ComponentProps } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import type { ActionResult } from '@/core/types';
import { safely } from '@/lib/safely';

export function ActionButton<T>({
  action,
  input,
  successMessage,
  children,
  ...props
}: ComponentProps<typeof Button> & {
  action: (input: unknown) => Promise<ActionResult<T>>;
  input: unknown;
  successMessage?: string;
}) {
  const [pending, start] = useTransition();
  function run() {
    start(async () => {
      const result = await safely(action(input));
      if (!result.ok) toast.error(result.error);
      else if (successMessage) toast.success(successMessage);
    });
  }
  return (
    <Button {...props} onClick={run} disabled={pending || props.disabled} aria-busy={pending}>
      {pending && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  );
}
