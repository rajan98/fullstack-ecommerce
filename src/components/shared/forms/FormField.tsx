'use client';

/** Label, error and ARIA wiring for one react-hook-form field; all Form* inputs build on it. */
import { useId, type ReactNode } from 'react';
import {
  Controller,
  type Control,
  type ControllerRenderProps,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';

export type BaseFieldProps<T extends FieldValues> = {
  control: Control<T, unknown, unknown>;
  name: FieldPath<T>;
  label: ReactNode;
  description?: ReactNode;
  className?: string;
};

export type FieldControl<T extends FieldValues> = ControllerRenderProps<T, FieldPath<T>> & {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
};

export function FormField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  className,
  children,
}: BaseFieldProps<T> & { children: (field: FieldControl<T>) => ReactNode }) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <Controller
      control={control as Control<T>}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid} className={className}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          {children({
            ...field,
            id,
            'aria-invalid': fieldState.invalid,
            'aria-describedby': fieldState.error ? errorId : undefined,
          })}
          {description && <FieldDescription>{description}</FieldDescription>}
          <FieldError id={errorId} errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}
