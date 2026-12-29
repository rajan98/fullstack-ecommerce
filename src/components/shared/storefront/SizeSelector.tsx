/** Size buttons; sold-out sizes are struck through, and disabled unless `selectSoldOut`. */
import { cn } from '@/lib/utils';

type Props = {
  sizes: { value: string; available: boolean }[];
  selected?: string;
  onSelect: (value: string) => void;
  /** Sold-out sizes can be picked (e.g. to ask for an email when they return). */
  selectSoldOut?: boolean;
};

export function SizeSelector({ sizes, selected, onSelect, selectSoldOut }: Props) {
  return (
    <div role="group" aria-label="Size" className="flex flex-wrap gap-2">
      {sizes.map(({ value, available }) => (
        <button
          key={value}
          type="button"
          disabled={!available && !selectSoldOut}
          aria-pressed={value === selected}
          aria-label={available ? value : `${value}, sold out`}
          onClick={() => onSelect(value)}
          className={cn(
            'h-11 min-w-11 rounded-md border px-3 text-sm font-medium hover:border-primary disabled:hover:border-border aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground',
            !available && 'text-muted-foreground line-through',
          )}
        >
          {value}
        </button>
      ))}
    </div>
  );
}
