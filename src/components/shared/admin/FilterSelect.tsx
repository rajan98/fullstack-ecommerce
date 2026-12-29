'use client';

/** A filter dropdown inside the DataTable search form that applies on change. */
import type { SelectOption } from '@/components/shared/forms/FormSelect';

type Props = { name: string; label: string; value: string; options: SelectOption[] };

export function FilterSelect({ name, label, value, options }: Props) {
  return (
    <select
      name={name}
      aria-label={label}
      defaultValue={value}
      onChange={(event) => event.currentTarget.form?.requestSubmit()}
      className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
    >
      <option value="">{label}: all</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
