import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { DataTable } from '@/components/shared/admin/DataTable';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { StatusBadge } from '@/components/shared/admin/StatusBadge';
import { Button } from '@/components/ui/button';
import { config } from '@/config';
import { isEnabled } from '@/config/features';
import { formatDateTime } from '@/lib/datetime';
import { firstParam, parseListParams } from '@/lib/list-params';
import { uuidSchema } from '@/lib/validation';
import { humanize } from '@/lib/utils';
import { requireStaff } from '@/modules/auth/session';
import { countPendingByVariant } from '@/modules/back-in-stock/service';
import {
  AdjustStockButton,
  StockHistorySheet,
} from '@/modules/catalog/components/admin/InventoryControls';
import { getStockHistory, listInventory, type InventoryRow } from '@/modules/catalog/service';

export const metadata: Metadata = { title: 'Inventory' };

const PATH = '/admin/inventory';

export default function InventoryPage({ searchParams }: PageProps<'/admin/inventory'>) {
  return (
    <>
      <PageHeader title="Inventory" description="Stock changes are recorded with a reason." />
      <Suspense fallback={<AdminSkeleton />}>
        <InventoryTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function InventoryTable({
  searchParams,
}: Pick<PageProps<'/admin/inventory'>, 'searchParams'>) {
  await requireStaff();
  const query = await searchParams;
  const params = parseListParams(query, {
    sorts: ['product', 'sku', 'stock'],
    defaultDir: 'asc',
    pageSize: 50,
  });
  const value = firstParam(query.stock);
  const stock = value === 'low' || value === 'out' ? value : undefined;
  const variantId = uuidSchema.safeParse(firstParam(query.variant)).data;
  const [data, history] = await Promise.all([
    listInventory(params, stock),
    variantId ? getStockHistory(variantId) : null,
  ]);
  const waiting = isEnabled('backInStock')
    ? await countPendingByVariant(data.items.map((row) => row.variantId))
    : null;

  const { lowStockThreshold } = config.commerce.inventory;
  const listQuery = new URLSearchParams(
    Object.entries({ q: params.q, stock, sort: params.sort, dir: params.dir, page: params.page })
      .filter(([, v]) => v)
      .map(([k, v]) => [k, String(v)]),
  );

  return (
    <>
      <DataTable
        basePath={PATH}
        data={data}
        params={params}
        rowId={(row) => row.variantId}
        searchPlaceholder="Search product or SKU…"
        filters={[
          {
            name: 'stock',
            label: 'Stock',
            options: [
              { value: 'low', label: `Low (${lowStockThreshold} or fewer)` },
              { value: 'out', label: 'Out of stock' },
            ],
          },
        ]}
        filterValues={{ stock }}
        emptyMessage="No variants found."
        columns={[
          {
            header: 'Product',
            sortKey: 'product',
            cell: (row) => (
              <Link href={`/admin/products/${row.productId}`} className="hover:underline">
                {row.productName}
              </Link>
            ),
          },
          { header: 'Variant', cell: (row) => row.title },
          {
            header: 'SKU',
            sortKey: 'sku',
            cell: (row) => <span className="font-mono text-xs">{row.sku}</span>,
          },
          {
            header: 'Stock',
            sortKey: 'stock',
            cell: (row) => (
              <StatusBadge
                tone={
                  row.stock <= 0 ? 'danger' : row.stock <= lowStockThreshold ? 'warning' : 'success'
                }
              >
                {row.stock}
              </StatusBadge>
            ),
          },
          ...(waiting
            ? [
                {
                  header: 'Waiting',
                  cell: (row: InventoryRow) => waiting.get(row.variantId) ?? '—',
                },
              ]
            : []),
          {
            header: 'Actions',
            className: 'text-right',
            cell: (row) => (
              <div className="flex justify-end gap-2">
                <Button asChild variant="ghost" size="sm">
                  <Link
                    href={`${PATH}?${new URLSearchParams([...listQuery, ['variant', row.variantId]])}`}
                    scroll={false}
                  >
                    History
                  </Link>
                </Button>
                <AdjustStockButton
                  variantId={row.variantId}
                  label={`${row.productName} – ${row.title}`}
                />
              </div>
            ),
          },
        ]}
      />

      {history && variantId && (
        <StockHistorySheet
          title={`${history.variant.product} – ${history.variant.title}`}
          closeHref={`${PATH}?${listQuery}`}
        >
          <div className="flex items-center justify-between gap-4">
            <p>
              <span className="font-mono text-xs">{history.variant.sku}</span> ·{' '}
              {history.variant.stock} in stock
            </p>
            <AdjustStockButton variantId={variantId} label={history.variant.sku} />
          </div>
          {history.movements.length === 0 && (
            <p className="text-muted-foreground">No stock changes yet.</p>
          )}
          <ul className="divide-y">
            {history.movements.map((movement) => (
              <li key={movement.id} className="space-y-1 py-2">
                <p className="flex justify-between font-medium">
                  <span>{humanize(movement.reason)}</span>
                  <span>{movement.delta > 0 ? `+${movement.delta}` : movement.delta}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(movement.createdAt)}
                  {movement.by && ` · ${movement.by}`}
                </p>
                {movement.note && <p className="text-xs">{movement.note}</p>}
              </li>
            ))}
          </ul>
        </StockHistorySheet>
      )}
    </>
  );
}
