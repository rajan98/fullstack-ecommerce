'use client';

/** Dropdown and checkbox fields bound to react-hook-form. */
import type { ReactNode } from 'react';
import type { FieldValues } from 'react-hook-form';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldLabel } from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FormField, type BaseFieldProps } from './FormField';

export type SelectOption = { value: string; label: string };

/** Radix Select can't use "" as an item value, so the empty choice is mapped to this. */
const EMPTY = '__empty__';

export function FormSelect<T extends FieldValues>({
  options,
  placeholder,
  emptyLabel,
  onValueChange,
  ...fieldProps
}: BaseFieldProps<T> & {
  options: SelectOption[];
  placeholder?: string;
  /** Adds a choice that stores "". */
  emptyLabel?: string;
  /** Runs after the user picks a value (e.g. to prefill other fields). */
  onValueChange?: (value: string) => void;
}) {
  return (
    <FormField {...fieldProps}>
      {({ value, onChange, onBlur, ref, id, ...aria }) => (
        <Select
          value={value === '' && emptyLabel ? EMPTY : (value ?? '')}
          onValueChange={(next) => {
            const chosen = next === EMPTY ? '' : next;
            onChange(chosen);
            onValueChange?.(chosen);
          }}
        >
          <SelectTrigger id={id} ref={ref} onBlur={onBlur} className="w-full" {...aria}>
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent>
            {emptyLabel && <SelectItem value={EMPTY}>{emptyLabel}</SelectItem>}
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </FormField>
  );
}

/** A single yes/no option with its label beside it. */
export function FormCheckbox<T extends FieldValues>({
  label,
  ...fieldProps
}: Omit<BaseFieldProps<T>, 'label'> & { label: ReactNode }) {
  return (
    <FormField {...fieldProps} label={null}>
      {({ value, onChange, id, ref, onBlur, name }) => (
        <Field orientation="horizontal">
          <Checkbox
            id={id}
            ref={ref}
            name={name}
            onBlur={onBlur}
            checked={Boolean(value)}
            onCheckedChange={(checked) => onChange(checked === true)}
          />
          <FieldLabel htmlFor={id} className="font-normal">
            {label}
          </FieldLabel>
        </Field>
      )}
    </FormField>
  );
}
