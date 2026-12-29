'use client';

/** Text-like inputs bound to react-hook-form. Usage: <FormInput control={form.control} name="city" label="City" /> */
import type { ComponentProps } from 'react';
import type { FieldValues } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormField, type BaseFieldProps } from './FormField';

type InputProps = Omit<ComponentProps<typeof Input>, 'name' | 'defaultValue' | 'value'>;

export function FormInput<T extends FieldValues>({
  control,
  name,
  label,
  description,
  className,
  ...props
}: BaseFieldProps<T> & InputProps) {
  return (
    <FormField {...{ control, name, label, description, className }}>
      {(field) => <Input {...field} value={field.value ?? ''} {...props} />}
    </FormField>
  );
}

/** Number input storing a number (null when empty). */
export function FormNumberInput<T extends FieldValues>({
  control,
  name,
  label,
  description,
  className,
  ...props
}: BaseFieldProps<T> & InputProps) {
  return (
    <FormField {...{ control, name, label, description, className }}>
      {({ value, onChange, ...field }) => (
        <Input
          {...field}
          type="number"
          value={value ?? ''}
          onChange={(event) =>
            onChange(event.target.value === '' ? null : Number(event.target.value))
          }
          {...props}
        />
      )}
    </FormField>
  );
}

/** Multi-line text. */
export function FormTextarea<T extends FieldValues>({
  control,
  name,
  label,
  description,
  className,
  ...props
}: BaseFieldProps<T> & Omit<ComponentProps<typeof Textarea>, 'name' | 'value'>) {
  return (
    <FormField {...{ control, name, label, description, className }}>
      {(field) => <Textarea {...field} value={field.value ?? ''} {...props} />}
    </FormField>
  );
}
