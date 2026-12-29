'use client';

/** Request a password reset link, or a new email verification link. */
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { FormInput } from '@/components/shared/forms/FormInput';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { authClient } from '@/lib/auth-client';
import { forgotPasswordSchema } from '../schemas';
import { authErrorMessage } from './auth-error';

type Props = { purpose: 'reset-password' | 'verify-email'; next?: string };

export function EmailLinkForm({ purpose, next = '/account' }: Props) {
  const [sent, setSent] = useState(false);
  const form = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const submit = form.handleSubmit(async ({ email }) => {
    const { error } =
      purpose === 'reset-password'
        ? await authClient.requestPasswordReset({ email, redirectTo: '/reset-password' })
        : await authClient.sendVerificationEmail({
            email,
            callbackURL: `/verify-email?verified=1&next=${encodeURIComponent(next)}`,
          });
    if (error) toast.error(authErrorMessage(error));
    else setSent(true);
  });

  // Same message whether or not the account exists.
  if (sent) {
    return (
      <p role="status" className="text-sm">
        If an account exists for that email, we’ve sent a link. Check your inbox.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <FormInput
        control={form.control}
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
      />
      <SubmitButton pending={form.formState.isSubmitting} className="w-full">
        Send link
      </SubmitButton>
    </form>
  );
}
