'use client';

/** Find an order with its number and the email or mobile used to place it. */
import { useRouter } from 'next/navigation';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { FormInput } from '@/components/shared/forms/FormInput';
import { useActionForm } from '@/hooks/useActionForm';
import { lookupOrderAction } from '../actions';
import { lookupSchema } from '../schemas';

export function LookupForm({ orderNumber }: { orderNumber: string }) {
  const router = useRouter();
  const { form, submit, pending } = useActionForm({
    schema: lookupSchema,
    defaultValues: { orderNumber, contact: '' },
    action: lookupOrderAction,
    onSuccess: (order) => router.push(`/orders/${order.orderNumber}`),
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <FormInput
        control={form.control}
        name="orderNumber"
        label="Order number"
        placeholder="SN-000123"
      />
      <FormInput
        control={form.control}
        name="contact"
        label="Email or mobile number"
        autoComplete="email"
      />
      <SubmitButton pending={pending} className="w-full">
        Find order
      </SubmitButton>
    </form>
  );
}
