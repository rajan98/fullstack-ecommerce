'use client';

/** A list of radio choices shown as cards (saved addresses, delivery and payment methods). */
import type { ReactNode } from 'react';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';

export type Choice = {
  value: string;
  label: ReactNode;
  hint?: ReactNode;
  aside?: ReactNode;
  disabled?: boolean;
};

export function ChoiceList({
  label,
  value,
  choices,
  onChange,
}: {
  /** Accessible name of the group. */
  label: string;
  value: string;
  choices: Choice[];
  onChange: (value: string) => void;
}) {
  return (
    <RadioGroup value={value} onValueChange={onChange} aria-label={label}>
      {choices.map((choice) => (
        <label
          key={choice.value}
          className={cn(
            'flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm',
            value === choice.value && 'border-primary',
            choice.disabled && 'cursor-not-allowed opacity-60',
          )}
        >
          <RadioGroupItem value={choice.value} disabled={choice.disabled} className="mt-0.5" />
          <span className="flex-1">
            <span className="font-medium">{choice.label}</span>
            {choice.hint && <span className="block text-muted-foreground">{choice.hint}</span>}
          </span>
          {choice.aside}
        </label>
      ))}
    </RadioGroup>
  );
}
