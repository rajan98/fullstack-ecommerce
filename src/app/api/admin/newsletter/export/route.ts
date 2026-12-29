/** Admin: newsletter subscribers as CSV, with each one's unsubscribe link for campaign tools. */
import type { NextRequest } from 'next/server';
import { isEnabled } from '@/config/features';
import { toCsv } from '@/lib/csv';
import { formatDate } from '@/lib/datetime';
import { hasRole } from '@/modules/auth/roles';
import { getSession } from '@/modules/auth/session';
import { SUBSCRIBER_STATUSES } from '@/modules/newsletter/labels';
import { exportSubscribers, unsubscribeUrl } from '@/modules/newsletter/service';

export async function GET(request: NextRequest) {
  if (!isEnabled('newsletter')) return new Response('Not found', { status: 404 });
  const session = await getSession();
  if (!session) return new Response('Please sign in', { status: 401 });
  if (!hasRole(session.user, ['admin'])) return new Response('Not allowed', { status: 403 });

  const status = SUBSCRIBER_STATUSES.find((s) => s === request.nextUrl.searchParams.get('status'));
  const rows = await exportSubscribers(status);
  const csv = toCsv(
    ['Email', 'Status', 'Subscribed on', 'Unsubscribe link'],
    rows.map((r) => [
      r.email,
      r.status,
      r.confirmedAt ? formatDate(r.confirmedAt) : '',
      unsubscribeUrl(r.token),
    ]),
  );
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="subscribers.csv"',
      'Cache-Control': 'no-store',
    },
  });
}
