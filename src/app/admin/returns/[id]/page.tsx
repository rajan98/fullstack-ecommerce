import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { StatusBadge } from '@/components/shared/admin/StatusBadge';
import { requireFeature } from '@/config/features';
import { formatDateTime } from '@/lib/datetime';
import { orNotFound } from '@/lib/db-helpers';
import { formatMoney } from '@/lib/money';
import { humanize } from '@/lib/utils';
import { uuidSchema } from '@/lib/validation';
import { hasRole } from '@/modules/auth/roles';
import { requireStaff } from '@/modules/auth/session';
import { getOrder } from '@/modules/orders/service';
import { ReturnActions } from '@/modules/returns/components/ReturnActions';
import { RETURN_TONES } from '@/modules/returns/labels';
import { exchangeTitles, getReturn, photoUrls } from '@/modules/returns/service';
import { nextActions } from '@/modules/returns/state';

export const metadata: Metadata = { title: 'Return request' };

export default function ReturnPage({ params }: PageProps<'/admin/returns/[id]'>) {
  requireFeature('returns');
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <ReturnView params={params} />
    </Suspense>
  );
}

async function ReturnView({ params }: Pick<PageProps<'/admin/returns/[id]'>, 'params'>) {
  const user = await requireStaff();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const request = await getReturn(id).catch(orNotFound);
  const [order, photos, replacements] = await Promise.all([
    getOrder(request.orderId),
    photoUrls(request.imageKeys),
    exchangeTitles(request.items.flatMap((i) => i.exchangeVariantId ?? [])),
  ]);

  return (
    <>
      <PageHeader
        title={`${humanize(request.type)} for order ${order.orderNumber}`}
        description={`Requested ${formatDateTime(request.createdAt)}`}
        actions={
          <ReturnActions
            id={request.id}
            next={nextActions(request.status, request.type)}
            isAdmin={hasRole(user, ['admin'])}
            needsUtr={order.paymentProvider === 'cod'}
          />
        }
      />
      <StatusBadge tone={RETURN_TONES[request.status]}>{humanize(request.status)}</StatusBadge>
      <div className="max-w-2xl space-y-4 rounded-lg border p-4 text-sm">
        <p>
          <Link href={`/admin/orders/${order.id}`} className="underline">
            View order
          </Link>{' '}
          · {order.email} · {order.phone}
        </p>
        <ul className="space-y-1">
          {request.items.map((item) => (
            <li key={item.id}>
              {item.quantity} × {item.orderItem.productName} ({item.orderItem.variantTitle}) ·{' '}
              {formatMoney(item.orderItem.unitPrice)}
              {item.exchangeVariantId &&
                ` → ${replacements.get(item.exchangeVariantId) ?? 'removed variant'}`}
            </li>
          ))}
        </ul>
        <p>Reason: {request.reason}</p>
        {request.comment && <p>Comment: {request.comment}</p>}
        {request.adminNote && <p>Note sent: {request.adminNote}</p>}
        {request.refundAmount && <p>Refunded: {formatMoney(request.refundAmount)}</p>}
        {request.replacementOrderId && (
          <p>
            <Link href={`/admin/orders/${request.replacementOrderId}`} className="underline">
              Replacement order
            </Link>
          </p>
        )}
        {photos.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {photos.map((url, i) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noreferrer">
                  {/* Signed, short-lived link to a private file. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`Buyer photo ${i + 1}`} className="size-32 object-cover" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
