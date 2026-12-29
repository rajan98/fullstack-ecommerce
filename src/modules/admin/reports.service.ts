/**
 * Dashboard numbers and sales reports, bucketed in the store time zone.
 *
 * "Sales" everywhere means money collected (paid online, or delivered cash on delivery) for orders
 * placed in the range, less their credit notes. Cancelled, unpaid-online and exchange orders never
 * count.
 */
import 'server-only';
import { sql, type SQL } from 'drizzle-orm';
import { config } from '@/config';
import { db } from '@/db/client';
import { bucketKeys, bucketOf, previousRange, type DateRange } from '@/lib/date-range';
import { getStateByGstCode } from '@/lib/india/states';
import { listOrders } from '@/modules/orders/queries';
import { paymentMethodLabel } from '@/modules/orders/labels';
import type { OrderStatus } from '@/modules/orders/state';
import type { ReportTable } from './report-table';

type Period = Pick<DateRange, 'from' | 'to'>;

const timeZone = () => config.localization.timezone;

async function rows<T extends Record<string, unknown>>(query: SQL): Promise<T[]> {
  return (await db.execute<T>(query)) as unknown as T[];
}

const between = (column: SQL, { from, to }: Period) =>
  sql`${column} >= ${from.toISOString()}::timestamptz and ${column} < ${to.toISOString()}::timestamptz`;

/** `placed` (orders placed in the period) and the ones whose money was collected. */
const placedOrders = (period: Period) => sql`
  placed as (
    select o.id, o.placed_at, o.status, o.payment_provider, o.total, o.shipping_address,
      (o.payment_status in ('paid', 'partially_refunded', 'refunded')
        or (o.payment_provider = 'cod' and o.status in ('delivered', 'refunded'))) as collected,
      coalesce((select sum(c.amount) from credit_notes c where c.order_id = o.id), 0) as refunded
    from orders o
    where ${between(sql`o.placed_at`, period)}
      and o.status not in ('pending_payment', 'cancelled')
      and o.payment_provider <> 'exchange'
  )`;

/** Items of collected orders, net of the units and value credited back. */
const soldItems = (period: Period) => sql`
  with ${placedOrders(period)},
  credited as (
    select l->>'key' as item_id, sum((l->>'lineTotal')::bigint) as amount,
      sum(coalesce((l->>'units')::int, 0)) as units
    from credit_notes c, jsonb_array_elements(c.lines) as l
    where c.order_id in (select id from placed)
    group by 1
  ),
  items as (
    select i.product_id, i.product_name, i.size,
      i.quantity - coalesce(cr.units, 0) as units,
      i.line_total - coalesce(cr.amount, 0) as sales
    from order_items i
    join placed p on p.id = i.order_id and p.collected
    left join credited cr on cr.item_id = i.id::text
  )`;

async function periodTotals(period: Period) {
  const [totals] = await rows<{
    revenue: number;
    orders: number;
    aov: number;
    codOrders: number;
    codValue: number;
    prepaidOrders: number;
    prepaidValue: number;
    delivered: number;
    returned: number;
  }>(sql`
    with ${placedOrders(period)}
    select
      coalesce(sum(total - refunded) filter (where collected), 0)::float8 as revenue,
      count(*)::int as orders,
      coalesce(round(avg(total)), 0)::float8 as aov,
      count(*) filter (where payment_provider = 'cod')::int as "codOrders",
      coalesce(sum(total) filter (where payment_provider = 'cod'), 0)::float8 as "codValue",
      count(*) filter (where payment_provider <> 'cod')::int as "prepaidOrders",
      coalesce(sum(total) filter (where payment_provider <> 'cod'), 0)::float8 as "prepaidValue",
      count(*) filter (where status in ('delivered', 'refunded'))::int as delivered,
      count(*) filter (where status in ('delivered', 'refunded') and exists (
        select 1 from return_requests r where r.order_id = placed.id and r.status <> 'rejected'
      ))::int as returned
    from placed
  `);
  const [customers] = await rows<{ n: number }>(sql`
    select count(*)::int as n from "user" u
    where u.role = 'customer' and ${between(sql`u.created_at`, period)}
  `);
  const t = totals!;
  return {
    ...t,
    newCustomers: customers!.n,
    returnRate: t.delivered ? (t.returned / t.delivered) * 100 : 0,
  };
}

export type PeriodTotals = Awaited<ReturnType<typeof periodTotals>>;

/** Headline numbers for the range and the same-length period before it. */
export async function getKpis(range: DateRange) {
  const [current, previous] = await Promise.all([
    periodTotals(range),
    periodTotals(previousRange(range)),
  ]);
  return { current, previous };
}

/** Sales and order count per day, week or month; empty periods are zero. */
export async function getRevenueSeries(range: DateRange) {
  const bucket = bucketOf(range);
  const data = await rows<{ key: string; sales: number; orders: number }>(sql`
    with ${placedOrders(range)}
    select to_char(date_trunc(${bucket}, placed_at at time zone ${timeZone()}), 'YYYY-MM-DD') as key,
      coalesce(sum(total - refunded) filter (where collected), 0)::float8 as sales,
      count(*)::int as orders
    from placed
    group by 1
  `);
  const byKey = new Map(data.map((row) => [row.key, row]));
  return {
    bucket,
    points: bucketKeys(range, bucket).map((key) => byKey.get(key) ?? { key, sales: 0, orders: 0 }),
  };
}

export async function getOrdersByStatus(range: Period) {
  return rows<{ status: OrderStatus; orders: number }>(sql`
    select status, count(*)::int as orders from orders o
    where ${between(sql`o.placed_at`, range)} and o.payment_provider <> 'exchange'
    group by status order by orders desc
  `);
}

export async function getTopProducts(range: Period, limit = 5) {
  return rows<{ name: string; units: number; sales: number }>(sql`
    ${soldItems(range)}
    select product_name as name, sum(units)::int as units, sum(sales)::float8 as sales
    from items group by product_name having sum(units) > 0
    order by units desc, sales desc limit ${limit}
  `);
}

export async function getTopSizes(range: Period, limit = 8) {
  return rows<{ size: string; units: number }>(sql`
    ${soldItems(range)}
    select size, sum(units)::int as units from items
    where size is not null group by size having sum(units) > 0
    order by units desc, size limit ${limit}
  `);
}

export async function getLowStock(limit = 8) {
  return rows<{ variantId: string; productId: string; name: string; title: string; stock: number }>(
    sql`
    select v.id as "variantId", p.id as "productId", p.name, v.title, v.stock
    from product_variants v join products p on p.id = v.product_id
    where p.status = 'active' and v.stock <= ${config.commerce.inventory.lowStockThreshold}
    order by v.stock, p.name, v.position limit ${limit}
  `,
  );
}

export const getRecentOrders = async (limit = 6) =>
  (await listOrders({ q: '', page: 1, pageSize: limit, sort: 'placedAt', dir: 'desc' })).items;

// ── Sales reports ────────────────────────────────────────────────────

export const SALES_REPORTS = {
  day: 'By day',
  product: 'By product',
  category: 'By category',
  payment: 'By payment method',
  state: 'By state',
} as const;

export type SalesReport = keyof typeof SALES_REPORTS;

const ITEM_NOTE = 'Item sales after discounts and refunds; shipping and COD fees are excluded.';

const reports: Record<SalesReport, (range: Period) => Promise<Omit<ReportTable, 'title'>>> = {
  day: async (range) => {
    const data = await rows<{
      day: string;
      orders: number;
      gross: number;
      refunds: number;
    }>(sql`
      with ${placedOrders(range)}
      select to_char(placed_at at time zone ${timeZone()}, 'YYYY-MM-DD') as day,
        count(*)::int as orders, sum(total)::float8 as gross, sum(refunded)::float8 as refunds
      from placed where collected group by 1 order by 1
    `);
    return {
      columns: [
        { label: 'Date' },
        { label: 'Orders', kind: 'number' },
        { label: 'Collected', kind: 'money' },
        { label: 'Refunds', kind: 'money' },
        { label: 'Sales', kind: 'money' },
      ],
      rows: data.map((d) => [d.day, d.orders, d.gross, d.refunds, d.gross - d.refunds]),
    };
  },
  product: async (range) => {
    const data = await rows<{ name: string; units: number; sales: number }>(sql`
      ${soldItems(range)}
      select product_name as name, sum(units)::int as units, sum(sales)::float8 as sales
      from items group by 1 order by sales desc, name
    `);
    return {
      description: ITEM_NOTE,
      columns: [
        { label: 'Product' },
        { label: 'Units', kind: 'number' },
        { label: 'Sales', kind: 'money' },
      ],
      rows: data.map((d) => [d.name, d.units, d.sales]),
    };
  },
  category: async (range) => {
    const data = await rows<{ name: string; units: number; sales: number }>(sql`
      ${soldItems(range)}
      select coalesce(c.name, 'Removed product') as name,
        sum(units)::int as units, sum(sales)::float8 as sales
      from items
      left join products pr on pr.id = items.product_id
      left join categories c on c.id = pr.category_id
      group by 1 order by sales desc, name
    `);
    return {
      description: `${ITEM_NOTE} Products are listed under their current category.`,
      columns: [
        { label: 'Category' },
        { label: 'Units', kind: 'number' },
        { label: 'Sales', kind: 'money' },
      ],
      rows: data.map((d) => [d.name, d.units, d.sales]),
    };
  },
  payment: async (range) => {
    const data = await rows<{
      provider: string;
      orders: number;
      gross: number;
      refunds: number;
    }>(sql`
      with ${placedOrders(range)}
      select payment_provider as provider, count(*)::int as orders,
        sum(total)::float8 as gross, sum(refunded)::float8 as refunds
      from placed where collected group by 1 order by gross desc
    `);
    return {
      columns: [
        { label: 'Payment method' },
        { label: 'Orders', kind: 'number' },
        { label: 'Collected', kind: 'money' },
        { label: 'Refunds', kind: 'money' },
        { label: 'Sales', kind: 'money' },
      ],
      rows: data.map((d) => [
        paymentMethodLabel(d.provider),
        d.orders,
        d.gross,
        d.refunds,
        d.gross - d.refunds,
      ]),
    };
  },
  state: async (range) => {
    const data = await rows<{ code: string; orders: number; sales: number }>(sql`
      with ${placedOrders(range)}
      select shipping_address->>'stateCode' as code, count(*)::int as orders,
        sum(total - refunded)::float8 as sales
      from placed where collected group by 1 order by sales desc
    `);
    return {
      columns: [
        { label: 'State' },
        { label: 'Orders', kind: 'number' },
        { label: 'Sales', kind: 'money' },
      ],
      rows: data.map((d) => [getStateByGstCode(d.code)?.name ?? d.code, d.orders, d.sales]),
    };
  },
};

export async function getSalesReport(report: SalesReport, range: Period): Promise<ReportTable> {
  return {
    title: `Sales ${SALES_REPORTS[report].toLowerCase()}`,
    ...(await reports[report](range)),
  };
}
