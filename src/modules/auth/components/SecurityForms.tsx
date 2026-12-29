'use client';

/** Change password and sign out other devices (account security page). */
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { FormInput } from '@/components/shared/forms/FormInput';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/auth-client';
import { changePasswordSchema } from '../schemas';
import { authErrorMessage } from './auth-error';

export function ChangePasswordForm() {
  const form = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', password: '', confirmPassword: '' },
  });

  const submit = form.handleSubmit(async ({ currentPassword, password }) => {
    const { error } = await authClient.changePassword({
      currentPassword,
      newPassword: password,
      revokeOtherSessions: true,
    });
    if (error) {
      toast.error(authErrorMessage(error));
      return;
    }
    toast.success('Password changed');
    form.reset();
  });

  return (
    <form onSubmit={submit} className="max-w-sm space-y-4" noValidate>
      <FormInput
        control={form.control}
        name="currentPassword"
        label="Current password"
        type="password"
        autoComplete="current-password"
      />
      <FormInput
        control={form.control}
        name="password"
        label="New password"
        type="password"
        autoComplete="new-password"
      />
      <FormInput
        control={form.control}
        name="confirmPassword"
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
      />
      <SubmitButton pending={form.formState.isSubmitting}>Update password</SubmitButton>
    </form>
  );
}

export function SignOutOtherSessionsButton() {
  const [pending, setPending] = useState(false);

  async function revoke() {
    setPending(true);
    const { error } = await authClient.revokeOtherSessions();
    setPending(false);
    if (error) toast.error(authErrorMessage(error));
    else toast.success('Signed out everywhere else');
  }

  return (
    <Button variant="outline" onClick={revoke} disabled={pending}>
      Sign out other devices
    </Button>
  );
}
