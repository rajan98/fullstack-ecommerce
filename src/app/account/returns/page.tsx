import type { Metadata } from 'next';
import Link from 'next/link';
import { StatusBadge } from '@/components/shared/admin/StatusBadge';
import { EmptyState } from '@/components/shared/storefront/EmptyState';
import { requireFeature } from '@/config/features';
import { formatDate } from '@/lib/datetime';
import { humanize } from '@/lib/utils';
import { requireUser } from '@/modules/auth/session';
import { AccountSection } from '@/modules/customers/components/AccountSection';
import { RETURN_TONES } from '@/modules/returns/labels';
import { listCustomerReturns } from '@/modules/returns/service';

export const metadata: Metadata = { title: 'My returns' };

export default function ReturnsPage() {
  requireFeature('returns');
  return (
    <AccountSection title="Returns">
      <Returns />
    </AccountSection>
  );
}

async function Returns() {
  const user = await requireUser();
  const requests = await listCustomerReturns(user.id);
  if (requests.length === 0) {
    return (
      <EmptyState
        title="No returns"
        description="To return or exchange an item, open the order after it is delivered."
      />
    );
  }
  return (
    <ul className="divide-y rounded-lg border">
      {requests.map((r) => (
        <li key={r.id} className="space-y-1 p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href={`/account/orders/${r.order.orderNumber}`}
              className="font-medium hover:underline"
            >
              {humanize(r.type)} · order {r.order.orderNumber}
            </Link>
            <StatusBadge tone={RETURN_TONES[r.status]}>{humanize(r.status)}</StatusBadge>
          </div>
          <p className="text-muted-foreground">
            {formatDate(r.createdAt)} · {r.reason}
          </p>
          <p>{r.items.map((i) => `${i.quantity} × ${i.orderItem.productName}`).join(', ')}</p>
          {r.adminNote && <p>{r.adminNote}</p>}
        </li>
      ))}
    </ul>
  );
}
