'use client';

/** Amount typed in rupees, stored in the form as paise. Usage: <MoneyInput name="price" … /> */
import type { FieldValues } from 'react-hook-form';
import { AmountInput } from './AmountInput';
import { FormField, type BaseFieldProps } from './FormField';

export function MoneyInput<T extends FieldValues>({
  placeholder,
  ...props
}: BaseFieldProps<T> & { placeholder?: string }) {
  return (
    <FormField {...props}>
      {(field) => <AmountInput {...field} placeholder={placeholder} />}
    </FormField>
  );
}
