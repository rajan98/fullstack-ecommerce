'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput } from '@/components/shared/forms/FormInput';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { config } from '@/config';
import { authClient } from '@/lib/auth-client';
import { PASSWORD_MIN_LENGTH, signUpSchema } from '../schemas';
import { authErrorMessage } from './auth-error';

export function SignUpForm({ next }: { next: string }) {
  const [sentTo, setSentTo] = useState('');
  const [message, setMessage] = useState('');
  const form = useForm({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  const submit = form.handleSubmit(async (values) => {
    setMessage('');
    const { error } = await authClient.signUp.email({
      ...values,
      callbackURL: `/verify-email?verified=1&next=${encodeURIComponent(next)}`,
    });
    if (error) setMessage(authErrorMessage(error));
    else if (config.auth.requireEmailVerification) setSentTo(values.email);
    else window.location.assign(next); // signed in already
  });

  if (sentTo) {
    return (
      <p role="status" className="text-sm">
        Check <strong>{sentTo}</strong> for a link to verify your email. It expires in 1 hour.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <FormInput control={form.control} name="name" label="Full name" autoComplete="name" />
      <FormInput
        control={form.control}
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
      />
      <FormInput
        control={form.control}
        name="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        description={`At least ${PASSWORD_MIN_LENGTH} characters`}
      />
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
      <SubmitButton pending={form.formState.isSubmitting} className="w-full">
        Create account
      </SubmitButton>
    </form>
  );
}
