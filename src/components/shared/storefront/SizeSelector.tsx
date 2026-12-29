/** Size buttons; sold-out sizes are struck through and disabled. */
type Props = {
  sizes: { value: string; available: boolean }[];
  selected?: string;
  onSelect: (value: string) => void;
};

export function SizeSelector({ sizes, selected, onSelect }: Props) {
  return (
    <div role="group" aria-label="Size" className="flex flex-wrap gap-2">
      {sizes.map(({ value, available }) => (
        <button
          key={value}
          type="button"
          disabled={!available}
          aria-pressed={value === selected}
          aria-label={available ? value : `${value}, sold out`}
          onClick={() => onSelect(value)}
          className="h-11 min-w-11 rounded-md border px-3 text-sm font-medium hover:border-primary disabled:text-muted-foreground disabled:line-through disabled:hover:border-border aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
        >
          {value}
        </button>
      ))}
    </div>
  );
}
