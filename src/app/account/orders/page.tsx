import type { Metadata } from 'next';
import Link from 'next/link';
import { StatusBadge } from '@/components/shared/admin/StatusBadge';
import { EmptyState } from '@/components/shared/storefront/EmptyState';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/datetime';
import { formatMoney } from '@/lib/money';
import { requireUser } from '@/modules/auth/session';
import { AccountSection } from '@/modules/customers/components/AccountSection';
import { ORDER_TONES, statusLabel } from '@/modules/orders/labels';
import { listCustomerOrders } from '@/modules/orders/queries';

export const metadata: Metadata = { title: 'My orders' };

export default function OrdersPage() {
  return (
    <AccountSection title="My orders">
      <Orders />
    </AccountSection>
  );
}

async function Orders() {
  const user = await requireUser();
  const orders = await listCustomerOrders(user.id);
  if (orders.length === 0) {
    return (
      <EmptyState
        title="No orders yet"
        action={
          <Button asChild>
            <Link href="/products">Start shopping</Link>
          </Button>
        }
      />
    );
  }
  return (
    <ul className="divide-y rounded-lg border">
      {orders.map((order) => (
        <li key={order.id}>
          <Link
            href={`/account/orders/${order.orderNumber}`}
            className="flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-muted/50"
          >
            <span>
              <span className="font-medium">{order.orderNumber}</span>
              <span className="block text-sm text-muted-foreground">
                {formatDate(order.placedAt)} ·{' '}
                {order.items.map((item) => item.productName).join(', ')}
              </span>
            </span>
            <span className="flex items-center gap-3">
              <StatusBadge tone={ORDER_TONES[order.status]}>
                {statusLabel(order.status)}
              </StatusBadge>
              <span className="font-medium">{formatMoney(order.total)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
