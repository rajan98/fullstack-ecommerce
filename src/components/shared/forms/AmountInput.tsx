'use client';

/** Compact rupee input storing paise; used by MoneyInput and admin grids. */
import { useState, type ComponentProps } from 'react';
import { Input } from '@/components/ui/input';
import { fromMinor, toMinor } from '@/lib/money';

const format = (value: unknown) => (typeof value === 'number' ? String(fromMinor(value)) : '');
const parse = (text: string) => (text === '' || text === '.' ? null : toMinor(Number(text)));

type Props = Omit<ComponentProps<typeof Input>, 'value' | 'onChange'> & {
  value: number | null | undefined;
  onChange: (paise: number | null) => void;
};

export function AmountInput({ value, onChange, ...props }: Props) {
  const current = value ?? null;
  const [text, setText] = useState(() => format(current));
  const [synced, setSynced] = useState(current);

  // Re-format when the value changes from outside (reset, bulk apply).
  if (current !== synced) {
    setSynced(current);
    if (parse(text) !== current) setText(format(current));
  }

  return (
    <Input
      {...props}
      inputMode="decimal"
      value={text}
      onChange={(event) => {
        const next = event.target.value;
        if (!/^\d*(\.\d{0,2})?$/.test(next)) return;
        const paise = parse(next);
        setText(next);
        setSynced(paise);
        onChange(paise);
      }}
    />
  );
}
