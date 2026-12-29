/** The dashboard's sections: headline numbers, charts, best sellers, stock and latest orders. */
import Link from 'next/link';
import type { ReactNode } from 'react';
import { KpiCard } from '@/components/shared/admin/KpiCard';
import { StatusBadge } from '@/components/shared/admin/StatusBadge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { DateRange } from '@/lib/date-range';
import { formatDateTime, formatDayMonth, formatMonth, parseDay } from '@/lib/datetime';
import { formatMoney } from '@/lib/money';
import { ORDER_TONES, statusLabel } from '@/modules/orders/labels';
import type { OrderStatus } from '@/modules/orders/state';
import {
  getKpis,
  getLowStock,
  getOrdersByStatus,
  getRecentOrders,
  getRevenueSeries,
  getTopProducts,
  getTopSizes,
  type PeriodTotals,
} from '../reports.service';
import { SalesChart, StatusDonut } from './Charts';

const STATUS_COLORS: Record<OrderStatus, string> = {
  pending_payment: '#fbbf24',
  confirmed: '#f59e0b',
  processing: '#d97706',
  shipped: '#3b82f6',
  delivered: '#16a34a',
  cancelled: '#dc2626',
  refunded: '#9ca3af',
};

const change = (now: number, before: number) => (before ? ((now - before) / before) * 100 : null);

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="text-sm text-muted-foreground">{children}</p>
);

function Kpis({ current, previous }: { current: PeriodTotals; previous: PeriodTotals }) {
  const money = (key: 'revenue' | 'aov') => formatMoney(current[key], { hideZeroDecimals: true });
  const split = (orders: number, value: number) =>
    `${orders} · ${formatMoney(value, { hideZeroDecimals: true })}`;
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <KpiCard
        label="Sales"
        value={money('revenue')}
        change={change(current.revenue, previous.revenue)}
        hint="Money collected, after refunds"
        href="/admin/reports"
      />
      <KpiCard
        label="Orders"
        value={current.orders}
        change={change(current.orders, previous.orders)}
      />
      <KpiCard
        label="Average order"
        value={money('aov')}
        change={change(current.aov, previous.aov)}
      />
      <KpiCard
        label="New customers"
        value={current.newCustomers}
        change={change(current.newCustomers, previous.newCustomers)}
      />
      <KpiCard label="Cash on delivery" value={split(current.codOrders, current.codValue)} />
      <KpiCard label="Prepaid" value={split(current.prepaidOrders, current.prepaidValue)} />
      <KpiCard
        label="Return rate"
        value={`${current.returnRate.toFixed(1)}%`}
        hint={`${current.returned} of ${current.delivered} delivered`}
      />
    </div>
  );
}

export async function Dashboard({ range }: { range: DateRange }) {
  const [kpis, series, statuses, products, sizes, lowStock, recent] = await Promise.all([
    getKpis(range),
    getRevenueSeries(range),
    getOrdersByStatus(range),
    getTopProducts(range),
    getTopSizes(range),
    getLowStock(),
    getRecentOrders(),
  ]);
  const label = (key: string) => {
    const date = parseDay(key);
    if (series.bucket === 'month') return formatMonth(date);
    return series.bucket === 'week' ? `w/c ${formatDayMonth(date)}` : formatDayMonth(date);
  };

  return (
    <div className="space-y-4">
      <Kpis {...kpis} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Panel title="Sales">
            <SalesChart points={series.points.map((p) => ({ label: label(p.key), ...p }))} />
          </Panel>
        </div>
        <Panel title="Orders by status">
          {statuses.length === 0 ? (
            <Empty>No orders in this period.</Empty>
          ) : (
            <>
              <StatusDonut
                slices={statuses.map((s) => ({
                  label: statusLabel(s.status),
                  value: s.orders,
                  fill: STATUS_COLORS[s.status],
                }))}
              />
              <ul className="mt-2 space-y-1 text-sm">
                {statuses.map((s) => (
                  <li key={s.status} className="flex items-center gap-2">
                    <span
                      className="size-2.5 rounded-full"
                      style={{ background: STATUS_COLORS[s.status] }}
                    />
                    <Link href={`/admin/orders?status=${s.status}`} className="hover:underline">
                      {statusLabel(s.status)}
                    </Link>
                    <span className="ml-auto tabular-nums">{s.orders}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Top products">
          {products.length === 0 ? (
            <Empty>No sales in this period.</Empty>
          ) : (
            <ol className="space-y-2 text-sm">
              {products.map((p) => (
                <li key={p.name} className="flex justify-between gap-3">
                  <span>{p.name}</span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {p.units} sold · {formatMoney(p.sales)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
        <Panel title="Top sizes">
          {sizes.length === 0 ? (
            <Empty>No sales in this period.</Empty>
          ) : (
            <ul className="flex flex-wrap gap-2 text-sm">
              {sizes.map((s) => (
                <li key={s.size} className="rounded-md border px-3 py-1.5">
                  <span className="font-medium">{s.size}</span>
                  <span className="ml-2 text-muted-foreground tabular-nums">{s.units} sold</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Low stock">
          {lowStock.length === 0 ? (
            <Empty>Nothing is running low.</Empty>
          ) : (
            <ul className="space-y-2 text-sm">
              {lowStock.map((v) => (
                <li key={v.variantId} className="flex justify-between gap-3">
                  <Link href={`/admin/products/${v.productId}`} className="hover:underline">
                    {v.name} <span className="text-muted-foreground">{v.title}</span>
                  </Link>
                  <span className={v.stock <= 0 ? 'text-destructive' : 'text-muted-foreground'}>
                    {v.stock <= 0 ? 'Sold out' : `${v.stock} left`}
                  </span>
                </li>
              ))}
              <li>
                <Link href="/admin/inventory?stock=low" className="font-medium hover:underline">
                  Manage stock
                </Link>
              </li>
            </ul>
          )}
        </Panel>
        <Panel title="Recent orders">
          {recent.length === 0 ? (
            <Empty>No orders yet.</Empty>
          ) : (
            <ul className="space-y-2 text-sm">
              {recent.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3">
                  <Link href={`/admin/orders/${o.id}`} className="min-w-0 hover:underline">
                    <span className="font-medium">{o.orderNumber}</span>
                    <span className="block truncate text-muted-foreground">
                      {o.name} · {formatDateTime(o.placedAt)}
                    </span>
                  </Link>
                  <span className="shrink-0 text-right">
                    {formatMoney(o.total)}
                    <span className="block">
                      <StatusBadge tone={ORDER_TONES[o.status]}>
                        {statusLabel(o.status)}
                      </StatusBadge>
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
