/**
 * Server-rendered list table; search, filters, sorting and paging live in the URL.
 * Usage: <DataTable basePath="/admin/products" columns={columns} data={page} params={params} rowId={(p) => p.id} />
 */
import { ArrowDown, ArrowUp, Search } from 'lucide-react';
import Form from 'next/form';
import Link from 'next/link';
import type { ReactNode } from 'react';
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
import type { Paginated } from '@/core/types';
import type { ListParams } from '@/lib/list-params';
import { cn } from '@/lib/utils';
import { FilterSelect } from './FilterSelect';
import type { SelectOption } from '@/components/shared/forms/FormSelect';
import { BulkActionBar, SelectionCheckbox, SelectionProvider } from './selection';

export type Column<T> = {
  header: string;
  cell: (row: T) => ReactNode;
  /** Makes the header a sort link. */
  sortKey?: string;
  className?: string;
};

export type Filter = { name: string; label: string; options: SelectOption[] };

type Props<T> = {
  basePath: string;
  columns: Column<T>[];
  data: Paginated<T>;
  params: ListParams;
  rowId: (row: T) => string;
  searchPlaceholder?: string;
  filters?: Filter[];
  /** Current filter values, kept in sort and page links. */
  filterValues?: Record<string, string | undefined>;
  /** Buttons shown when rows are selected (client components using useSelection). */
  bulkActions?: ReactNode;
  emptyMessage?: string;
};

export function DataTable<T>({
  basePath,
  columns,
  data,
  params,
  rowId,
  searchPlaceholder = 'Search…',
  filters = [],
  filterValues = {},
  bulkActions,
  emptyMessage = 'Nothing found.',
}: Props<T>) {
  const href = (changes: Record<string, string | number | undefined>) => {
    const query = new URLSearchParams();
    const state = { ...filterValues, q: params.q, sort: params.sort, dir: params.dir, ...changes };
    for (const [key, value] of Object.entries(state)) {
      if (value !== undefined && value !== '') query.set(key, String(value));
    }
    return `${basePath}?${query}`;
  };
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));

  return (
    <SelectionProvider>
      <div className="space-y-3">
        <Form action={basePath} className="flex flex-wrap items-center gap-2" replace>
          <input type="hidden" name="sort" value={params.sort} />
          <input type="hidden" name="dir" value={params.dir} />
          <div className="relative min-w-48 flex-1 sm:max-w-xs">
            <Search className="absolute top-2 left-2 size-4 text-muted-foreground" />
            <Input
              key={params.q}
              type="search"
              name="q"
              defaultValue={params.q}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="pl-8"
            />
          </div>
          {filters.map((filter) => (
            <FilterSelect
              key={`${filter.name}-${filterValues[filter.name] ?? ''}`}
              {...filter}
              value={filterValues[filter.name] ?? ''}
            />
          ))}
          <Button type="submit" variant="outline">
            Search
          </Button>
        </Form>

        {bulkActions && <BulkActionBar>{bulkActions}</BulkActionBar>}

        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                {bulkActions && (
                  <TableHead className="w-10">
                    <SelectionCheckbox ids={data.items.map(rowId)} label="Select all on page" />
                  </TableHead>
                )}
                {columns.map((column) => (
                  <TableHead
                    key={column.header}
                    className={column.className}
                    aria-sort={
                      column.sortKey === params.sort
                        ? params.dir === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : undefined
                    }
                  >
                    {column.sortKey ? (
                      <Link
                        href={href({
                          sort: column.sortKey,
                          dir:
                            params.sort === column.sortKey && params.dir === 'asc' ? 'desc' : 'asc',
                        })}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        {column.header}
                        {params.sort === column.sortKey &&
                          (params.dir === 'asc' ? (
                            <ArrowUp className="size-3" />
                          ) : (
                            <ArrowDown className="size-3" />
                          ))}
                      </Link>
                    ) : (
                      column.header
                    )}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((row) => (
                <TableRow key={rowId(row)}>
                  {bulkActions && (
                    <TableCell>
                      <SelectionCheckbox ids={[rowId(row)]} label="Select row" />
                    </TableCell>
                  )}
                  {columns.map((column) => (
                    <TableCell key={column.header} className={column.className}>
                      {column.cell(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
              {data.items.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={columns.length + (bulkActions ? 1 : 0)}
                    className="h-24 text-center text-muted-foreground"
                  >
                    {emptyMessage}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <nav aria-label="Pagination" className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            {data.total} {data.total === 1 ? 'item' : 'items'} · page {data.page} of {pages}
          </span>
          <div className="flex gap-2">
            {[
              { label: 'Previous', page: data.page - 1, disabled: data.page <= 1 },
              { label: 'Next', page: data.page + 1, disabled: data.page >= pages },
            ].map((link) => (
              <Button
                key={link.label}
                asChild={!link.disabled}
                variant="outline"
                size="sm"
                disabled={link.disabled}
                className={cn(link.disabled && 'pointer-events-none')}
              >
                {link.disabled ? (
                  link.label
                ) : (
                  <Link href={href({ page: link.page })}>{link.label}</Link>
                )}
              </Button>
            ))}
          </div>
        </nav>
      </div>
    </SelectionProvider>
  );
}
