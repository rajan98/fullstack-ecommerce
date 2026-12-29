'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { FormInput } from '@/components/shared/forms/FormInput';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { authClient } from '@/lib/auth-client';
import { resetPasswordSchema } from '../schemas';
import { authErrorMessage } from './auth-error';

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const form = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const submit = form.handleSubmit(async ({ password }) => {
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    if (error) {
      toast.error(authErrorMessage(error));
      return;
    }
    toast.success('Password changed. Sign in with your new password.');
    router.push('/sign-in');
  });

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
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
      <SubmitButton pending={form.formState.isSubmitting} className="w-full">
        Change password
      </SubmitButton>
    </form>
  );
}
