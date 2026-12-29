'use client';

/**
 * URL-driven filters: a sidebar on desktop and a sheet on phones. Pages describe the groups;
 * each change updates the query string, so back/forward and sharing just work.
 */
import { SlidersHorizontal } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { useUrlState } from '@/hooks/useUrlState';

type Option = { value: string; label: string; swatch?: string };

export type FilterGroup =
  /** Any number of values: checkboxes, size chips or color dots. */
  | { type: 'checkbox' | 'chips' | 'swatches'; name: string; label: string; options: Option[] }
  /** One value at a time (select again to clear). */
  | { type: 'single'; name: string; label: string; options: Option[] }
  | { type: 'range'; label: string; min: number; max: number }
  | { type: 'toggle'; name: string; label: string; option: string };

export function FilterSidebar({ groups }: { groups: FilterGroup[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <aside aria-label="Filters" className="hidden w-60 shrink-0 lg:block">
        <FilterPanel groups={groups} />
      </aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="outline" className="self-start lg:hidden">
            <SlidersHorizontal /> Filters
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Filters</SheetTitle>
          </SheetHeader>
          <div className="space-y-6 px-4 pb-6">
            <FilterPanel groups={groups} />
            <Button className="w-full" onClick={() => setOpen(false)}>
              Show results
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function FilterPanel({ groups }: { groups: FilterGroup[] }) {
  const { params, setParams, pending } = useUrlState();
  const id = useId();
  const keys = groups.flatMap((g) => (g.type === 'range' ? ['min', 'max'] : [g.name]));
  const active = keys.some((key) => params.has(key));

  function toggle(name: string, value: string) {
    const values = params.getAll(name);
    setParams({
      [name]: values.includes(value) ? values.filter((v) => v !== value) : [...values, value],
    });
  }

  return (
    <div className="space-y-6" aria-busy={pending}>
      {active && (
        <Button
          variant="link"
          size="sm"
          className="px-0"
          onClick={() => setParams(Object.fromEntries(keys.map((key) => [key, null])))}
        >
          Clear all filters
        </Button>
      )}
      {groups.map((group) => (
        <fieldset key={group.label} className="space-y-2">
          <legend className="mb-2 text-sm font-semibold">{group.label}</legend>

          {group.type === 'checkbox' &&
            group.options.map((option) => (
              <label key={option.value} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={params.getAll(group.name).includes(option.value)}
                  onCheckedChange={() => toggle(group.name, option.value)}
                />
                {option.label}
              </label>
            ))}

          {(group.type === 'chips' || group.type === 'swatches') && (
            <div className="flex flex-wrap gap-2">
              {group.options.map((option) => {
                const pressed = params.getAll(group.name).includes(option.value);
                return group.type === 'chips' ? (
                  <Button
                    key={option.value}
                    type="button"
                    size="sm"
                    variant={pressed ? 'default' : 'outline'}
                    aria-pressed={pressed}
                    onClick={() => toggle(group.name, option.value)}
                  >
                    {option.label}
                  </Button>
                ) : (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={pressed}
                    aria-label={option.label}
                    title={option.label}
                    onClick={() => toggle(group.name, option.value)}
                    className="flex size-9 items-center justify-center rounded-full border-2 border-transparent aria-pressed:border-primary"
                  >
                    <span
                      className="size-6 rounded-full border border-foreground/20"
                      style={{ backgroundColor: option.swatch }}
                    />
                  </button>
                );
              })}
            </div>
          )}

          {group.type === 'single' && (
            <div className="flex flex-col items-start gap-1">
              {group.options.map((option) => {
                const selected = params.get(group.name) === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setParams({ [group.name]: selected ? null : option.value })}
                    className="text-sm hover:underline aria-pressed:font-semibold aria-pressed:text-primary"
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          )}

          {group.type === 'toggle' && (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={params.get(group.name) === '1'}
                onCheckedChange={(checked) =>
                  setParams({ [group.name]: checked === true ? '1' : null })
                }
              />
              {group.option}
            </label>
          )}

          {group.type === 'range' && (
            <PriceRange
              key={`${params.get('min')}-${params.get('max')}`}
              id={id}
              min={params.get('min') ?? ''}
              max={params.get('max') ?? ''}
              placeholders={group}
              onApply={(min, max) => setParams({ min: min || null, max: max || null })}
            />
          )}
        </fieldset>
      ))}
    </div>
  );
}

function PriceRange({
  id,
  min,
  max,
  placeholders,
  onApply,
}: {
  id: string;
  min: string;
  max: string;
  placeholders: { min: number; max: number };
  onApply: (min: string, max: string) => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onApply(String(data.get('min') ?? ''), String(data.get('max') ?? ''));
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      {(['min', 'max'] as const).map((name) => (
        <Input
          key={name}
          id={`${id}-${name}`}
          name={name}
          type="number"
          min={0}
          inputMode="numeric"
          defaultValue={name === 'min' ? min : max}
          placeholder={String(placeholders[name])}
          aria-label={name === 'min' ? 'Minimum price' : 'Maximum price'}
          className="w-20"
        />
      ))}
      <Button type="submit" variant="outline" size="sm">
        Go
      </Button>
    </form>
  );
}
