'use client';

/** Pick, order and add the values of one variant option (colors with swatches, or sizes). */
import { ArrowLeft, ArrowRight, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { ProductOption } from '@/db/schema/catalog';

type OptionValue = ProductOption['values'][number];

type Props = {
  label: string;
  values: OptionValue[];
  /** Ready-made choices from config; the order is used when they are added. */
  suggestions: OptionValue[];
  withSwatch?: boolean;
  onChange: (values: OptionValue[]) => void;
};

export function OptionValuesEditor({ label, values, suggestions, withSwatch, onChange }: Props) {
  const [name, setName] = useState('');
  const [swatch, setSwatch] = useState('#888888');
  const selected = new Set(values.map((v) => v.value.toLowerCase()));
  const order = suggestions.map((s) => s.value);

  function add(value: OptionValue) {
    if (!value.value || selected.has(value.value.toLowerCase())) return;
    // Sizes keep their config order (XS, S, M…); colors keep the order they were picked.
    const rank = withSwatch ? -1 : order.indexOf(value.value);
    const index = rank === -1 ? -1 : values.findIndex((v) => order.indexOf(v.value) > rank);
    const next = [...values];
    next.splice(index === -1 ? next.length : index, 0, value);
    onChange(next);
  }

  function addCustom() {
    add(withSwatch ? { value: name.trim(), swatch } : { value: name.trim() });
    setName('');
  }

  function move(from: number, to: number) {
    const next = [...values];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  }

  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>

      {values.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {values.map((option, index) => (
            <li
              key={option.value}
              className="flex items-center gap-1 rounded-lg border px-1 py-0.5"
            >
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Move ${option.value} earlier`}
                disabled={index === 0}
                onClick={() => move(index, index - 1)}
              >
                <ArrowLeft />
              </Button>
              {withSwatch && <Swatch color={option.swatch} />}
              <span className="text-sm">{option.value}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Move ${option.value} later`}
                disabled={index === values.length - 1}
                onClick={() => move(index, index + 1)}
              >
                <ArrowRight />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Remove ${option.value}`}
                onClick={() => onChange(values.filter((_, i) => i !== index))}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-1">
        {suggestions
          .filter((s) => !selected.has(s.value.toLowerCase()))
          .map((suggestion) => (
            <Button
              key={suggestion.value}
              type="button"
              variant="outline"
              size="xs"
              onClick={() => add(suggestion)}
            >
              <Plus />
              {withSwatch && <Swatch color={suggestion.swatch} />}
              {suggestion.value}
            </Button>
          ))}
      </div>

      <div className="flex max-w-sm gap-2">
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            addCustom();
          }}
          placeholder={`Custom ${label.toLowerCase()}`}
          aria-label={`Custom ${label.toLowerCase()}`}
          maxLength={30}
        />
        {withSwatch && (
          <input
            type="color"
            value={swatch}
            onChange={(event) => setSwatch(event.target.value)}
            aria-label="Swatch color"
            className="h-8 w-10 shrink-0 rounded-lg border"
          />
        )}
        <Button type="button" variant="outline" onClick={addCustom} disabled={!name.trim()}>
          Add
        </Button>
      </div>
    </fieldset>
  );
}

function Swatch({ color }: { color?: string }) {
  return (
    <span aria-hidden className="size-3 rounded-full border" style={{ backgroundColor: color }} />
  );
}
