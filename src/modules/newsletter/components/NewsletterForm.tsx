'use client';

/** Footer sign-up; the address is added after the emailed link is confirmed. */
import { useState } from 'react';
import { FormInput } from '@/components/shared/forms/FormInput';
import { Honeypot } from '@/components/shared/forms/Honeypot';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { useActionForm } from '@/hooks/useActionForm';
import { safely } from '@/lib/safely';
import { subscribeAction } from '../actions';
import { subscribeSchema } from '../schemas';

export function NewsletterForm() {
  const [sent, setSent] = useState(false);
  const { form, submit, pending } = useActionForm({
    schema: subscribeSchema,
    defaultValues: { email: '', website: '' },
    action: (values) => safely(subscribeAction(values)),
    onSuccess: () => {
      form.reset();
      setSent(true);
    },
  });

  if (sent) {
    return <p role="status">Check your inbox and confirm your email to finish signing up.</p>;
  }
  return (
    <form onSubmit={submit} className="space-y-2" noValidate>
      <div className="flex flex-wrap items-end gap-2">
        <FormInput
          control={form.control}
          name="email"
          type="email"
          label="Email for news and offers"
          autoComplete="email"
          className="min-w-48 flex-1"
        />
        <SubmitButton pending={pending}>Subscribe</SubmitButton>
      </div>
      <Honeypot {...form.register('website')} />
    </form>
  );
}
