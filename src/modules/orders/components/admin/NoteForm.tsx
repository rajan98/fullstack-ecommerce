'use client';

/** Internal note on an order; buyers never see it. */
import { useRef, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { Textarea } from '@/components/ui/textarea';
import { safely } from '@/lib/safely';
import { addNoteAction } from '../../actions';

export function NoteForm({ orderId }: { orderId: string }) {
  const [pending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = new FormData(event.currentTarget).get('message');
    start(async () => {
      const result = await safely(addNoteAction({ orderId, message }));
      if (!result.ok) toast.error(result.error);
      else form.current?.reset();
    });
  }

  return (
    <form ref={form} onSubmit={submit} className="space-y-2">
      <Textarea name="message" aria-label="Internal note" placeholder="Internal note" required />
      <SubmitButton pending={pending} size="sm" variant="outline">
        Add note
      </SubmitButton>
    </form>
  );
}
