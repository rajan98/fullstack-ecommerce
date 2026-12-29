'use client';

import { useState } from 'react';
import { FormInput, FormTextarea } from '@/components/shared/forms/FormInput';
import { Honeypot } from '@/components/shared/forms/Honeypot';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { useActionForm } from '@/hooks/useActionForm';
import { safely } from '@/lib/safely';
import { sendContactMessageAction } from '../../actions';
import { contactSchema } from '../../schemas';

const empty = { name: '', email: '', subject: '', message: '', website: '' };

export function ContactForm() {
  const [sent, setSent] = useState(false);
  const { form, submit, pending } = useActionForm({
    schema: contactSchema,
    defaultValues: empty,
    action: (values) => safely(sendContactMessageAction(values)),
    onSuccess: () => {
      form.reset(empty);
      setSent(true);
    },
  });

  if (sent) {
    return (
      <p role="status" className="rounded-lg bg-muted p-4">
        Thanks for writing. We’ll reply by email.
      </p>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput control={form.control} name="name" label="Your name" autoComplete="name" />
        <FormInput
          control={form.control}
          name="email"
          type="email"
          label="Email"
          autoComplete="email"
        />
      </div>
      <FormInput control={form.control} name="subject" label="Subject" />
      <FormTextarea control={form.control} name="message" label="Message" rows={6} />
      <Honeypot {...form.register('website')} />
      <SubmitButton pending={pending}>Send message</SubmitButton>
    </form>
  );
}
