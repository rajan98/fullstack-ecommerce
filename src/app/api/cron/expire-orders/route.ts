/**
 * Cancel unpaid orders past their TTL and put the stock back. Called by cron (vercel.json) with
 * "Authorization: Bearer <CRON_SECRET>".
 */
import { timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { env } from '@/config/env';
import { tags } from '@/lib/cache-tags';
import { expireOrders } from '@/modules/checkout/service';

function authorized(request: Request): boolean {
  const secret = env.CRON_SECRET;
  if (!secret) return false;
  const received = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export async function GET(request: Request) {
  if (!authorized(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const cancelled = await expireOrders();
  if (cancelled > 0) revalidateTag(tags.catalog, { expire: 0 });
  return Response.json({ cancelled });
}
