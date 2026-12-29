import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { StatusBadge } from '@/components/shared/admin/StatusBadge';
import { addressLines } from '@/lib/address';
import { formatDate } from '@/lib/datetime';
import { orNotFound } from '@/lib/db-helpers';
import { formatMoney } from '@/lib/money';
import { requireRole } from '@/modules/auth/session';
import { getCustomer } from '@/modules/customers/admin-service';
import { CustomerActions } from '@/modules/customers/components/admin/CustomerActions';
import { listAddresses } from '@/modules/customers/service';
import { ORDER_TONES, statusLabel } from '@/modules/orders/labels';
import { listCustomerOrders } from '@/modules/orders/queries';

export const metadata: Metadata = { title: 'Customer' };

export default function CustomerPage({ params }: PageProps<'/admin/customers/[id]'>) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <CustomerView params={params} />
    </Suspense>
  );
}

async function CustomerView({ params }: Pick<PageProps<'/admin/customers/[id]'>, 'params'>) {
  const admin = await requireRole(['admin']);
  const { id } = await params;
  const customer = await getCustomer(id).catch(orNotFound);
  const [addresses, orders] = await Promise.all([listAddresses(id), listCustomerOrders(id)]);

  return (
    <>
      <PageHeader
        title={customer.name}
        description={`Joined ${formatDate(customer.createdAt)}`}
        actions={
          admin.id !== customer.id && (
            <CustomerActions
              userId={customer.id}
              role={customer.role}
              banned={Boolean(customer.banned)}
            />
          )
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section className="space-y-3 rounded-lg border p-4">
          <h2 className="font-semibold">Orders</h2>
          {orders.length === 0 ? (
            <p className="text-sm text-muted-foreground">No orders yet.</p>
          ) : (
            <ul className="divide-y text-sm">
              {orders.map((order) => (
                <li key={order.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <Link href={`/admin/orders/${order.id}`} className="underline">
                    {order.orderNumber}
                  </Link>
                  <span className="text-muted-foreground">{formatDate(order.placedAt)}</span>
                  <StatusBadge tone={ORDER_TONES[order.status]}>
                    {statusLabel(order.status)}
                  </StatusBadge>
                  <span>{formatMoney(order.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className="space-y-6">
          <section className="space-y-1 rounded-lg border p-4 text-sm break-words">
            <h2 className="font-semibold">Profile</h2>
            <p>{customer.email}</p>
            <p>{customer.phone ?? 'No mobile number'}</p>
            <p>{customer.emailVerified ? 'Email verified' : 'Email not verified'}</p>
            {customer.banned && <p className="text-destructive">Banned: {customer.banReason}</p>}
          </section>
          <section className="space-y-3 rounded-lg border p-4 text-sm">
            <h2 className="font-semibold">Addresses</h2>
            {addresses.length === 0 && <p className="text-muted-foreground">None saved.</p>}
            {addresses.map((address) => (
              <address key={address.id} className="not-italic">
                {addressLines(address).map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </address>
            ))}
          </section>
        </div>
      </div>
    </>
  );
}
