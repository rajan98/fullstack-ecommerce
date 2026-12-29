'use client';

/** Sort order picker that updates the URL. */
import { useUrlState } from '@/hooks/useUrlState';

type Props = { options: { value: string; label: string }[]; value: string };

export function SortSelect({ options, value }: Props) {
  const { params, setParams } = useUrlState();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">Sort by</span>
      <select
        value={params.get('sort') ?? value}
        onChange={(event) => setParams({ sort: event.target.value })}
        className="h-9 rounded-lg border border-input bg-background px-2"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
