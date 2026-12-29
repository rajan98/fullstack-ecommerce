'use client';

/** Pick a CSV, check what it changes, then import it. */
import { useState, useTransition, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { safely } from '@/lib/safely';
import { importProductsAction, previewImportAction } from '../../actions';
import type { ImportPreview } from '../../import';
import { MAX_CSV_CHARS } from '../../schemas';

const SHOWN_ROWS = 200;

export function ProductImport() {
  const [csv, setCsv] = useState('');
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [pending, startTransition] = useTransition();

  function reset() {
    setCsv('');
    setPreview(null);
    setFileKey((key) => key + 1);
  }

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setPreview(null);
    if (file.size > MAX_CSV_CHARS) {
      toast.error('The file is too large (2 MB at most)');
      return;
    }
    const text = await file.text();
    setCsv(text);
    startTransition(async () => {
      const result = await safely(previewImportAction({ csv: text }));
      if (result.ok) setPreview(result.data);
      else toast.error(result.error);
    });
  }

  function confirm() {
    startTransition(async () => {
      const result = await safely(importProductsAction({ csv }));
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const { created, updated } = result.data;
      toast.success(`Imported: ${created} new, ${updated} updated products`);
      reset();
    });
  }

  const changes = preview?.rows.filter((r) => r.action !== 'no change') ?? [];
  const errors = preview?.errors ?? [];

  return (
    <div className="space-y-4">
      <label className="block max-w-sm space-y-1 text-sm font-medium">
        CSV file
        <Input key={fileKey} type="file" accept=".csv,text/csv" onChange={choose} />
      </label>

      {pending && <p role="status">Working…</p>}

      {preview && (
        <div className="space-y-3">
          <p role="status" className="font-medium">
            {errors.length
              ? `${errors.length} problem${errors.length > 1 ? 's' : ''} to fix before importing`
              : changes.length
                ? `${changes.length} row${changes.length > 1 ? 's' : ''} will change; ${preview.rows.length - changes.length} unchanged`
                : 'Nothing to change: the file matches the catalog'}
          </p>
          {errors.length > 0 && (
            <ul className="space-y-1 rounded-md border border-destructive/50 p-3 text-sm">
              {errors.slice(0, SHOWN_ROWS).map((e, i) => (
                <li key={i}>
                  <span className="font-medium">
                    Line {e.line}
                    {e.sku && ` (${e.sku})`}:
                  </span>{' '}
                  {e.message}
                </li>
              ))}
              {errors.length > SHOWN_ROWS && <li>…and {errors.length - SHOWN_ROWS} more</li>}
            </ul>
          )}
          {changes.length > 0 && (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Line</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Changes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {changes.slice(0, SHOWN_ROWS).map((row) => (
                    <TableRow key={row.line}>
                      <TableCell>{row.line}</TableCell>
                      <TableCell className="font-mono text-xs">{row.sku}</TableCell>
                      <TableCell>{row.action}</TableCell>
                      <TableCell className="whitespace-normal">{row.changes.join(' · ')}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {changes.length > SHOWN_ROWS && (
            <p className="text-sm text-muted-foreground">Showing the first {SHOWN_ROWS} changes.</p>
          )}
          <div className="flex gap-2">
            <Button onClick={confirm} disabled={pending || errors.length > 0 || !changes.length}>
              Import
            </Button>
            <Button variant="outline" onClick={reset} disabled={pending}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
