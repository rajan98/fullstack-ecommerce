'use client';

/** Add / edit form for one saved address, shown in a dialog. */
import { AddressForm } from '@/components/shared/forms/AddressForm';
import { FormCheckbox } from '@/components/shared/forms/FormSelect';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { config } from '@/config';
import { useActionForm } from '@/hooks/useActionForm';
import { createAddressAction, updateAddressAction } from '../actions';
import { addressFormSchema, type AddressFormValues } from '../schemas';
import type { Address } from '../service';

const emptyValues = (): AddressFormValues => ({
  label: '',
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  landmark: '',
  city: '',
  stateCode: '',
  postalCode: '',
  country: config.shipping.countries[0]!,
  gstin: '',
  isDefaultShipping: false,
  isDefaultBilling: false,
});

const toValues = (address: Address): AddressFormValues => ({
  ...address,
  label: address.label ?? '',
  line2: address.line2 ?? '',
  landmark: address.landmark ?? '',
  gstin: address.gstin ?? '',
});

export function AddressEditor({ address, onSaved }: { address?: Address; onSaved: () => void }) {
  const { form, submit, pending } = useActionForm({
    schema: addressFormSchema,
    defaultValues: address ? toValues(address) : emptyValues(),
    action: (values) =>
      address ? updateAddressAction({ ...values, id: address.id }) : createAddressAction(values),
    successMessage: address ? 'Address updated' : 'Address added',
    onSuccess: onSaved,
  });

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <AddressForm control={form.control} />
      <FormCheckbox
        control={form.control}
        name="isDefaultShipping"
        label="Use as default shipping address"
      />
      <FormCheckbox
        control={form.control}
        name="isDefaultBilling"
        label="Use as default billing address"
      />
      <SubmitButton pending={pending} className="w-full">
        Save address
      </SubmitButton>
    </form>
  );
}
