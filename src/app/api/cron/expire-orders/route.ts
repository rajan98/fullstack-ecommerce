/**
 * Cancel unpaid orders past their TTL and put the stock back. Called by cron (vercel.json) with
 * "Authorization: Bearer <CRON_SECRET>".
 */
import { revalidateTag } from 'next/cache';
import { tags } from '@/lib/cache-tags';
import { isCronRequest } from '@/lib/cron';
import { expireOrders } from '@/modules/checkout/service';

export async function GET(request: Request) {
  if (!isCronRequest(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const cancelled = await expireOrders();
  if (cancelled > 0) revalidateTag(tags.catalog, { expire: 0 });
  return Response.json({ cancelled });
}
