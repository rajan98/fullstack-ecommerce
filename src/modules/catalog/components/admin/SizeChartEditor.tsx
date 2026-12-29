'use client';

/** Editable size table: the first column is the size; add or remove measurement columns. */
import { Plus, Trash2, X } from 'lucide-react';
import { useController, type Control } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { SizeChartFormValues } from './SizeChartForm';

export function SizeChartEditor({ control }: { control: Control<SizeChartFormValues> }) {
  const columns = useController({ control, name: 'columns' });
  const rows = useController({ control, name: 'rows' });
  const header = columns.field.value;
  const body = rows.field.value;
  const error = columns.fieldState.error ?? rows.fieldState.error;

  const setCell = (r: number, c: number, value: string) =>
    rows.field.onChange(
      body.map((row, i) => (i === r ? row.map((cell, j) => (j === c ? value : cell)) : row)),
    );

  function removeColumn(c: number) {
    columns.field.onChange(header.filter((_, j) => j !== c));
    rows.field.onChange(body.map((row) => row.filter((_, j) => j !== c)));
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-1">
          <thead>
            <tr>
              {header.map((column, c) => (
                <th key={c}>
                  <div className="flex items-center gap-1">
                    <Input
                      value={column}
                      aria-label={`Column ${c + 1} name`}
                      className="min-w-24 font-semibold"
                      onChange={(event) =>
                        columns.field.onChange(
                          header.map((h, j) => (j === c ? event.target.value : h)),
                        )
                      }
                    />
                    {c > 0 && header.length > 2 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Remove column ${column}`}
                        onClick={() => removeColumn(c)}
                      >
                        <X />
                      </Button>
                    )}
                  </div>
                </th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {body.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c}>
                    <Input
                      value={cell}
                      aria-label={`${header[c] || `Column ${c + 1}`}, row ${r + 1}`}
                      onChange={(event) => setCell(r, c, event.target.value)}
                    />
                  </td>
                ))}
                <td>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove row ${r + 1}`}
                    onClick={() => rows.field.onChange(body.filter((_, i) => i !== r))}
                  >
                    <Trash2 />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {error && (
        <p className="text-sm text-destructive">Check that every size and column is filled.</p>
      )}
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => rows.field.onChange([...body, header.map(() => '')])}
        >
          <Plus /> Row
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={header.length >= 8}
          onClick={() => {
            columns.field.onChange([...header, '']);
            rows.field.onChange(body.map((row) => [...row, '']));
          }}
        >
          <Plus /> Column
        </Button>
      </div>
    </div>
  );
}
