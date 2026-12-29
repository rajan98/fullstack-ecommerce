'use client';

/** Amount typed in rupees, stored in the form as paise. Usage: <MoneyInput name="price" … /> */
import { useState, type ComponentProps } from 'react';
import type { FieldValues } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { fromMinor, toMinor } from '@/lib/money';
import { FormField, type BaseFieldProps, type FieldControl } from './FormField';

function AmountBox<T extends FieldValues>({
  value,
  onChange,
  ...field
}: FieldControl<T> & Pick<ComponentProps<typeof Input>, 'placeholder'>) {
  const [text, setText] = useState(() =>
    typeof value === 'number' ? String(fromMinor(value)) : '',
  );

  return (
    <Input
      {...field}
      inputMode="decimal"
      value={text}
      onChange={(event) => {
        const next = event.target.value;
        if (!/^\d*(\.\d{0,2})?$/.test(next)) return;
        setText(next);
        onChange(next === '' || next === '.' ? null : toMinor(Number(next)));
      }}
    />
  );
}

export function MoneyInput<T extends FieldValues>({
  placeholder,
  ...props
}: BaseFieldProps<T> & { placeholder?: string }) {
  return (
    <FormField {...props}>
      {(field) => <AmountBox {...field} placeholder={placeholder} />}
    </FormField>
  );
}
