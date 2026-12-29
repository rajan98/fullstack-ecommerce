import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { getShipping } from '@/adapters/shipping';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { DataTable } from '@/components/shared/admin/DataTable';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { StatusBadge } from '@/components/shared/admin/StatusBadge';
import type { ShipmentStatus } from '@/core/ports/shipping';
import { formatDate, formatRelative } from '@/lib/datetime';
import { firstParam, parseListParams } from '@/lib/list-params';
import { requireStaff } from '@/modules/auth/session';
import { BookCouriersDialog } from '@/modules/shipping/components/BookCouriersDialog';
import { ShipmentBulkActions } from '@/modules/shipping/components/ShipmentBulkActions';
import { listOrdersAwaitingCourier, listShipments } from '@/modules/shipping/shipments';
import { SHIPMENT_LABELS, SHIPMENT_TONES } from '@/modules/shipping/status';

export const metadata: Metadata = { title: 'Shipments' };

export default function ShipmentsPage({ searchParams }: PageProps<'/admin/shipments'>) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <ShipmentTable searchParams={searchParams} />
    </Suspense>
  );
}

async function ShipmentTable({
  searchParams,
}: Pick<PageProps<'/admin/shipments'>, 'searchParams'>) {
  await requireStaff();
  const query = await searchParams;
  const params = parseListParams(query, { sorts: ['createdAt', 'updatedAt'] });
  const statuses = Object.keys(SHIPMENT_LABELS) as ShipmentStatus[];
  const filters = { status: statuses.find((s) => s === firstParam(query.status)) };
  const automated = getShipping().automated;
  const [data, waiting] = await Promise.all([
    listShipments(params, filters),
    automated ? listOrdersAwaitingCourier() : [],
  ]);

  return (
    <>
      <PageHeader
        title="Shipments"
        actions={waiting.length > 0 && <BookCouriersDialog orders={waiting} />}
      />
      <DataTable
        basePath="/admin/shipments"
        data={data}
        params={params}
        rowId={(r) => r.shipment.id}
        searchPlaceholder="Order no. or AWB…"
        filters={[
          {
            name: 'status',
            label: 'Status',
            options: statuses.map((value) => ({ value, label: SHIPMENT_LABELS[value] })),
          },
        ]}
        filterValues={filters}
        bulkActions={automated ? <ShipmentBulkActions /> : undefined}
        emptyMessage="No shipments yet."
        columns={[
          {
            header: 'Order',
            cell: ({ shipment, orderNumber }) => (
              <Link
                href={`/admin/orders/${shipment.orderId}`}
                className="font-medium hover:underline"
              >
                {orderNumber}
              </Link>
            ),
          },
          {
            header: 'Courier',
            cell: ({ shipment }) => (
              <>
                {shipment.carrier}
                <span className="block font-mono text-muted-foreground">
                  {shipment.trackingUrl ? (
                    <a
                      href={shipment.trackingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline"
                    >
                      {shipment.awb}
                    </a>
                  ) : (
                    shipment.awb
                  )}
                </span>
              </>
            ),
          },
          {
            header: 'Status',
            cell: ({ shipment }) => {
              const status = shipment.status as ShipmentStatus;
              return (
                <StatusBadge tone={SHIPMENT_TONES[status]}>{SHIPMENT_LABELS[status]}</StatusBadge>
              );
            },
          },
          {
            header: 'Pickup',
            cell: ({ shipment }) =>
              shipment.pickupScheduledAt ? formatDate(shipment.pickupScheduledAt) : '—',
          },
          {
            header: 'Booked',
            sortKey: 'createdAt',
            cell: ({ shipment }) => formatDate(shipment.createdAt),
          },
          {
            header: 'Last update',
            sortKey: 'updatedAt',
            cell: ({ shipment }) => formatRelative(shipment.updatedAt),
          },
        ]}
      />
    </>
  );
}
