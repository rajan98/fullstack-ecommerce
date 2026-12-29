'use client';

import { useRouter } from 'next/navigation';
import { FormInput } from '@/components/shared/forms/FormInput';
import { PhoneInput } from '@/components/shared/forms/IndiaInputs';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useActionForm } from '@/hooks/useActionForm';
import { updateProfileAction } from '../actions';
import { profileSchema } from '../schemas';

type Props = { email: string; name: string; phone: string };

export function ProfileForm({ email, name, phone }: Props) {
  const router = useRouter();
  const { form, submit, pending } = useActionForm({
    schema: profileSchema,
    defaultValues: { name, phone },
    action: updateProfileAction,
    successMessage: 'Profile saved',
    onSuccess: () => router.refresh(),
  });

  return (
    <form onSubmit={submit} className="max-w-sm space-y-4" noValidate>
      <FormInput control={form.control} name="name" label="Full name" autoComplete="name" />
      <PhoneInput control={form.control} name="phone" label="Mobile number" />
      <Field>
        <FieldLabel htmlFor="email">Email</FieldLabel>
        <Input id="email" value={email} readOnly disabled />
        <FieldDescription>Your sign-in email.</FieldDescription>
      </Field>
      <SubmitButton pending={pending}>Save changes</SubmitButton>
    </form>
  );
}
