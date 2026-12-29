'use client';

/** Row selection for DataTable bulk actions. */
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { Checkbox } from '@/components/ui/checkbox';

type Selection = {
  selected: string[];
  toggle: (ids: string[], on: boolean) => void;
  clear: () => void;
};

const SelectionContext = createContext<Selection | null>(null);

export function SelectionProvider({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState<string[]>([]);
  const value = useMemo<Selection>(
    () => ({
      selected,
      toggle: (ids, on) =>
        setSelected((current) =>
          on ? [...new Set([...current, ...ids])] : current.filter((id) => !ids.includes(id)),
        ),
      clear: () => setSelected([]),
    }),
    [selected],
  );
  return <SelectionContext.Provider value={value}>{children}</SelectionContext.Provider>;
}

/** Selected row ids; use inside a DataTable's bulk action bar. */
export function useSelection(): Selection {
  const context = useContext(SelectionContext);
  if (!context) throw new Error('useSelection must be used inside a DataTable');
  return context;
}

export function SelectionCheckbox({ ids, label }: { ids: string[]; label: string }) {
  const { selected, toggle } = useSelection();
  const count = ids.filter((id) => selected.includes(id)).length;
  return (
    <Checkbox
      aria-label={label}
      checked={count === 0 ? false : count === ids.length ? true : 'indeterminate'}
      onCheckedChange={(checked) => toggle(ids, checked === true)}
    />
  );
}

/** Shows its children only while rows are selected. */
export function BulkActionBar({ children }: { children: ReactNode }) {
  const { selected, clear } = useSelection();
  if (selected.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md bg-muted px-3 py-2 text-sm">
      <span>{selected.length} selected</span>
      {children}
      <button type="button" className="underline" onClick={clear}>
        Clear
      </button>
    </div>
  );
}
