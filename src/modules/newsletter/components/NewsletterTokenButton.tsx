'use client';

/**
 * Confirm or unsubscribe with a button: mail scanners open links, so visiting alone does nothing.
 */
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { safely } from '@/lib/safely';
import { confirmSubscriptionAction, unsubscribeAction } from '../actions';

const COPY = {
  confirm: {
    action: confirmSubscriptionAction,
    button: 'Confirm subscription',
    done: 'You’re subscribed. Thank you!',
  },
  unsubscribe: {
    action: unsubscribeAction,
    button: 'Unsubscribe',
    done: 'You’ve been unsubscribed.',
  },
};

export function NewsletterTokenButton({ kind, token }: { kind: keyof typeof COPY; token: string }) {
  const { action, button, done } = COPY[kind];
  const [message, setMessage] = useState<string>();
  const [pending, startTransition] = useTransition();

  if (message) return <p role="status">{message}</p>;
  return (
    <Button
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await safely(action({ token }));
          if (!result.ok) toast.error(result.error);
          else setMessage(result.data.done ? done : 'This link is no longer valid.');
        })
      }
    >
      {button}
    </Button>
  );
}
