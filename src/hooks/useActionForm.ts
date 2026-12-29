'use client';

/**
 * react-hook-form + Zod + a server action: field errors and toasts handled once.
 * Usage: const { form, submit, pending } = useActionForm({ schema, defaultValues, action })
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type DefaultValues, type FieldValues, type Path } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import type { ActionResult } from '@/core/types';

type Options<Input extends FieldValues, Output, Data> = {
  schema: z.ZodType<Output, Input>;
  defaultValues: DefaultValues<Input>;
  /** Receives the raw form values; the server validates them again. */
  action: (values: Input) => Promise<ActionResult<Data>>;
  successMessage?: string;
  onSuccess?: (data: Data) => void;
};

export function useActionForm<Input extends FieldValues, Output, Data>({
  schema,
  defaultValues,
  action,
  successMessage,
  onSuccess,
}: Options<Input, Output, Data>) {
  const form = useForm<Input, unknown, Output>({
    resolver: zodResolver(schema),
    defaultValues,
  });

  const submit = form.handleSubmit(async () => {
    const result = await action(form.getValues());
    if (!result.ok) {
      for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
        form.setError(field as Path<Input>, { message: messages[0] });
      }
      toast.error(result.error);
      return;
    }
    if (successMessage) toast.success(successMessage);
    onSuccess?.(result.data);
  });

  return { form, submit, pending: form.formState.isSubmitting };
}
