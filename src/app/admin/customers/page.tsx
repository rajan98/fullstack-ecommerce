import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { DataTable } from '@/components/shared/admin/DataTable';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { StatusBadge } from '@/components/shared/admin/StatusBadge';
import { formatDate } from '@/lib/datetime';
import { firstParam, parseListParams } from '@/lib/list-params';
import { formatMoney } from '@/lib/money';
import { humanize } from '@/lib/utils';
import { requireRole } from '@/modules/auth/session';
import { listCustomers } from '@/modules/customers/admin-service';

export const metadata: Metadata = { title: 'Customers' };

const ROLES = ['customer', 'staff', 'admin'] as const;

export default function CustomersPage({ searchParams }: PageProps<'/admin/customers'>) {
  return (
    <>
      <PageHeader title="Customers" />
      <Suspense fallback={<AdminSkeleton />}>
        <CustomerTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function CustomerTable({
  searchParams,
}: Pick<PageProps<'/admin/customers'>, 'searchParams'>) {
  await requireRole(['admin']);
  const query = await searchParams;
  const params = parseListParams(query, { sorts: ['createdAt', 'name', 'orders', 'spent'] });
  const filters = { role: ROLES.find((r) => r === firstParam(query.role)) };
  const data = await listCustomers(params, filters);

  return (
    <DataTable
      basePath="/admin/customers"
      data={data}
      params={params}
      rowId={(c) => c.id}
      searchPlaceholder="Name, email or mobile…"
      filters={[
        {
          name: 'role',
          label: 'Role',
          options: ROLES.map((value) => ({ value, label: humanize(value) })),
        },
      ]}
      filterValues={filters}
      emptyMessage="No customers found."
      columns={[
        {
          header: 'Customer',
          sortKey: 'name',
          cell: (c) => (
            <Link href={`/admin/customers/${c.id}`} className="font-medium hover:underline">
              {c.name}
              <span className="block font-normal text-muted-foreground">{c.email}</span>
            </Link>
          ),
        },
        { header: 'Orders', sortKey: 'orders', cell: (c) => c.orders },
        { header: 'Spent', sortKey: 'spent', cell: (c) => formatMoney(c.spent) },
        { header: 'Joined', sortKey: 'createdAt', cell: (c) => formatDate(c.createdAt) },
        { header: 'Role', cell: (c) => humanize(c.role) },
        {
          header: 'Status',
          cell: (c) =>
            c.banned ? (
              <StatusBadge tone="danger">Banned</StatusBadge>
            ) : (
              <StatusBadge tone="success">Active</StatusBadge>
            ),
        },
      ]}
    />
  );
}
