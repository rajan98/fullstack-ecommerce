'use client';

/** India-specific inputs: +91 mobile, PIN code, state and GSTIN. */
import type { FieldValues } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { INDIAN_STATES } from '@/lib/india/states';
import { FormField, type BaseFieldProps } from './FormField';
import { FormSelect } from './FormSelect';

const STATE_OPTIONS = [...INDIAN_STATES]
  .sort((a, b) => a.name.localeCompare(b.name))
  .map((state) => ({ value: state.gstCode, label: state.name }));

/** Mobile number with a fixed +91 prefix; the value may hold "+91…" or 10 digits. */
export function PhoneInput<T extends FieldValues>(props: BaseFieldProps<T>) {
  return (
    <FormField {...props}>
      {({ value, ...field }) => (
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">+91</span>
          <Input
            {...field}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={15}
            value={String(value ?? '').replace(/^\+91/, '')}
          />
        </div>
      )}
    </FormField>
  );
}

/** 6-digit PIN code; other characters are ignored while typing. */
export function PincodeInput<T extends FieldValues>(props: BaseFieldProps<T>) {
  return (
    <FormField {...props}>
      {({ value, onChange, ...field }) => (
        <Input
          {...field}
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          value={value ?? ''}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, ''))}
        />
      )}
    </FormField>
  );
}

/** Indian state / union territory; the value is the GST state code. */
export function StateSelect<T extends FieldValues>(props: BaseFieldProps<T>) {
  return <FormSelect {...props} options={STATE_OPTIONS} placeholder="Select state" />;
}

/** GSTIN, upper-cased as typed. */
export function GstinInput<T extends FieldValues>(props: BaseFieldProps<T>) {
  return (
    <FormField {...props}>
      {({ value, onChange, ...field }) => (
        <Input
          {...field}
          maxLength={15}
          autoComplete="off"
          value={value ?? ''}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
        />
      )}
    </FormField>
  );
}
