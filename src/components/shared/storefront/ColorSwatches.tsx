/** Color dots; buttons when `onSelect` is given (product page), decoration otherwise (cards). */
import { cn } from '@/lib/utils';

type Color = { value: string; swatch?: string };

type Props = {
  colors: Color[];
  selected?: string;
  onSelect?: (value: string) => void;
};

const dot = 'rounded-full border border-foreground/20';

export function ColorSwatches({ colors, selected, onSelect }: Props) {
  if (colors.length === 0) return null;
  if (!onSelect) {
    return (
      <p className="flex gap-1">
        <span className="sr-only">Colors: {colors.map((c) => c.value).join(', ')}</span>
        {colors.map((color) => (
          <span
            key={color.value}
            aria-hidden
            title={color.value}
            className={cn(dot, 'size-3')}
            style={{ backgroundColor: color.swatch }}
          />
        ))}
      </p>
    );
  }
  return (
    <div role="group" aria-label="Color" className="flex flex-wrap gap-2">
      {colors.map((color) => (
        <button
          key={color.value}
          type="button"
          aria-pressed={color.value === selected}
          aria-label={color.value}
          title={color.value}
          onClick={() => onSelect(color.value)}
          className="flex size-10 items-center justify-center rounded-full border-2 border-transparent aria-pressed:border-primary"
        >
          <span className={cn(dot, 'size-7')} style={{ backgroundColor: color.swatch }} />
        </button>
      ))}
    </div>
  );
}
