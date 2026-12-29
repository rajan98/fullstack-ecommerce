/** − quantity + control. */
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

type Props = {
  value: number;
  max: number;
  onChange: (value: number) => void;
  /** What is being counted, for screen readers, e.g. "quantity of Oxford Shirt". */
  label?: string;
};

export function QuantityStepper({ value, max, onChange, label = 'quantity' }: Props) {
  return (
    <div role="group" aria-label={label} className="flex w-fit items-center rounded-lg border">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Decrease ${label}`}
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <Minus />
      </Button>
      <span aria-live="polite" className="w-8 text-center text-sm">
        {value}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Increase ${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus />
      </Button>
    </div>
  );
}
