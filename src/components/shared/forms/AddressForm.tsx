'use client';

/**
 * Address fields used by the account, checkout and admin. The parent owns the form:
 * <AddressForm control={form.control} />, or with `prefix` for a nested object.
 */
import type { Control, FieldPath, FieldValues } from 'react-hook-form';
import { config } from '@/config';
import type { AddressInput } from '@/lib/validation';
import { FormInput } from './FormInput';
import { GstinInput, PhoneInput, PincodeInput, StateSelect } from './IndiaInputs';

export function AddressForm<T extends FieldValues>({
  control,
  prefix,
  extras = true,
}: {
  control: Control<T, unknown, unknown>;
  /** Object holding the fields, e.g. "shippingAddress". */
  prefix?: string;
  /** Show the address-book fields (label and GSTIN). */
  extras?: boolean;
}) {
  const isIndia = config.localization.country === 'IN';
  const at = (name: keyof AddressInput) => (prefix ? `${prefix}.${name}` : name) as FieldPath<T>;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormInput control={control} name={at('fullName')} label="Full name" autoComplete="name" />
      {isIndia ? (
        <PhoneInput control={control} name={at('phone')} label="Mobile number" />
      ) : (
        <FormInput control={control} name={at('phone')} label="Phone" autoComplete="tel" />
      )}
      {isIndia ? (
        <PincodeInput control={control} name={at('postalCode')} label="PIN code" />
      ) : (
        <FormInput
          control={control}
          name={at('postalCode')}
          label="Postal code"
          autoComplete="postal-code"
        />
      )}
      <FormInput
        control={control}
        name={at('city')}
        label="City / town"
        autoComplete="address-level2"
      />
      <FormInput
        control={control}
        name={at('line1')}
        label="Flat, house no., building, street"
        autoComplete="address-line1"
        className="sm:col-span-2"
      />
      <FormInput
        control={control}
        name={at('line2')}
        label="Area, colony (optional)"
        autoComplete="address-line2"
      />
      <FormInput control={control} name={at('landmark')} label="Landmark (optional)" />
      {isIndia ? (
        <StateSelect control={control} name={at('stateCode')} label="State" />
      ) : (
        <FormInput control={control} name={at('stateCode')} label="State / region" />
      )}
      {extras && (
        <FormInput control={control} name={at('label')} label="Label, e.g. Home (optional)" />
      )}
      {extras && isIndia && (
        <div className="sm:col-span-2">
          <GstinInput
            control={control}
            name={at('gstin')}
            label="GSTIN (optional, for business purchases)"
          />
        </div>
      )}
    </div>
  );
}
