'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormInput } from '@/components/shared/forms/FormInput';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { authClient } from '@/lib/auth-client';
import { signInSchema } from '../schemas';
import { authErrorMessage } from './auth-error';

export function SignInForm({ next }: { next: string }) {
  const [message, setMessage] = useState('');
  const form = useForm({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  const submit = form.handleSubmit(async ({ email, password }) => {
    setMessage('');
    // On success the client navigates to callbackURL.
    const { error } = await authClient.signIn.email({ email, password, callbackURL: next });
    if (!error) return;
    setMessage(
      error.code === 'EMAIL_NOT_VERIFIED'
        ? `Please verify your email first. We’ve sent a new link to ${email}.`
        : authErrorMessage(error),
    );
  });

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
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
        autoComplete="current-password"
      />
      <div className="text-right text-sm">
        <Link href="/forgot-password" className="underline-offset-4 hover:underline">
          Forgot password?
        </Link>
      </div>
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
      <SubmitButton pending={form.formState.isSubmitting} className="w-full">
        Sign in
      </SubmitButton>
    </form>
  );
}
