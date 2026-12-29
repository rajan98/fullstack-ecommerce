import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { DataTable } from '@/components/shared/admin/DataTable';
import { DateRangeFields } from '@/components/shared/admin/DateRangeFields';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { StatusBadge } from '@/components/shared/admin/StatusBadge';
import { formatDateTime } from '@/lib/datetime';
import { firstParam, parseListParams } from '@/lib/list-params';
import { formatMoney } from '@/lib/money';
import { requireStaff } from '@/modules/auth/session';
import {
  ORDER_TONES,
  PAYMENT_TONES,
  isPaymentMethod,
  paymentMethodLabel,
  statusLabel,
} from '@/modules/orders/labels';
import { listOrders } from '@/modules/orders/queries';
import { ORDER_STATUSES, PAYMENT_STATUSES } from '@/modules/orders/state';

export const metadata: Metadata = { title: 'Orders' };

export default function OrdersPage({ searchParams }: PageProps<'/admin/orders'>) {
  return (
    <>
      <PageHeader title="Orders" />
      <Suspense fallback={<AdminSkeleton />}>
        <OrderTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const oneOf = <T extends string>(value: string | undefined, allowed: readonly T[]) =>
  allowed.find((item) => item === value);
const day = (value: string | undefined) => (value && DAY.test(value) ? value : undefined);
const options = <T extends string>(values: readonly T[], label: (value: T) => string) =>
  values.map((value) => ({ value, label: label(value) }));

async function OrderTable({ searchParams }: Pick<PageProps<'/admin/orders'>, 'searchParams'>) {
  await requireStaff();
  const query = await searchParams;
  const params = parseListParams(query, { sorts: ['placedAt', 'total', 'orderNumber'] });
  const method = firstParam(query.paymentMethod);
  const filters = {
    status: oneOf(firstParam(query.status), ORDER_STATUSES),
    paymentStatus: oneOf(firstParam(query.paymentStatus), PAYMENT_STATUSES),
    paymentMethod: method && isPaymentMethod(method) ? method : undefined,
    from: day(firstParam(query.from)),
    to: day(firstParam(query.to)),
  };
  const data = await listOrders(params, filters);

  return (
    <DataTable
      basePath="/admin/orders"
      data={data}
      params={params}
      rowId={(order) => order.id}
      searchPlaceholder="Order no., email or mobile…"
      filters={[
        { name: 'status', label: 'Status', options: options(ORDER_STATUSES, statusLabel) },
        {
          name: 'paymentStatus',
          label: 'Payment',
          options: options(PAYMENT_STATUSES, statusLabel),
        },
        {
          name: 'paymentMethod',
          label: 'Method',
          options: options(['razorpay', 'cod'], paymentMethodLabel),
        },
      ]}
      filterValues={filters}
      toolbar={<DateRangeFields from={filters.from} to={filters.to} />}
      emptyMessage="No orders found."
      columns={[
        {
          header: 'Order',
          sortKey: 'orderNumber',
          cell: (o) => (
            <Link href={`/admin/orders/${o.id}`} className="font-medium hover:underline">
              {o.orderNumber}
            </Link>
          ),
        },
        { header: 'Date', sortKey: 'placedAt', cell: (o) => formatDateTime(o.placedAt) },
        {
          header: 'Customer',
          cell: (o) => (
            <>
              {o.name}
              <span className="block text-muted-foreground">{o.email}</span>
            </>
          ),
        },
        {
          header: 'Status',
          cell: (o) => (
            <StatusBadge tone={ORDER_TONES[o.status]}>{statusLabel(o.status)}</StatusBadge>
          ),
        },
        {
          header: 'Payment',
          cell: (o) => (
            <StatusBadge tone={PAYMENT_TONES[o.paymentStatus]}>
              {paymentMethodLabel(o.paymentProvider)} · {statusLabel(o.paymentStatus)}
            </StatusBadge>
          ),
        },
        {
          header: 'Total',
          sortKey: 'total',
          className: 'text-right',
          cell: (o) => formatMoney(o.total),
        },
      ]}
    />
  );
}
