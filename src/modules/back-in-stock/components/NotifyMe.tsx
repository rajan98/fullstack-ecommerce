'use client';

/** "Email me when it's back" for a sold-out size; signed-in buyers get their email filled in. */
import { useEffect, useState } from 'react';
import { FormInput } from '@/components/shared/forms/FormInput';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { useActionForm } from '@/hooks/useActionForm';
import { safely } from '@/lib/safely';
import { requestBackInStockAction } from '../actions';
import { backInStockSchema } from '../schemas';

export function NotifyMe({ variantId }: { variantId: string }) {
  const [sentTo, setSentTo] = useState<string>();
  const { form, submit, pending } = useActionForm({
    schema: backInStockSchema,
    defaultValues: { variantId, email: '', website: '' },
    action: (values) => safely(requestBackInStockAction(values)),
    onSuccess: () => setSentTo(form.getValues('email')),
  });

  useEffect(() => {
    // Loaded on demand: only sold-out sizes need the auth client on the product page.
    void import('@/lib/auth-client').then(async ({ authClient }) => {
      const email = (await authClient.getSession()).data?.user.email;
      if (email && !form.getValues('email')) form.setValue('email', email);
    });
  }, [form]);

  if (sentTo) {
    return (
      <p role="status" className="rounded-md bg-muted p-3 text-sm">
        We’ll email {sentTo} when it’s back.
      </p>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <p className="text-sm font-medium">This size is sold out.</p>
      <div className="flex flex-wrap items-end gap-2">
        <FormInput
          control={form.control}
          name="email"
          type="email"
          label="Email me when it’s back"
          autoComplete="email"
          className="min-w-52 flex-1"
        />
        <SubmitButton pending={pending}>Notify me</SubmitButton>
      </div>
      <input
        {...form.register('website')}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        className="absolute -left-[9999px]"
      />
    </form>
  );
}
