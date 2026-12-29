/**
 * Daily cleanup (vercel.json, 03:00 IST) with "Authorization: Bearer <CRON_SECRET>": guest carts
 * idle for 30 days, rate limit counters older than a day and expired verification tokens.
 */
import { cleanUp } from '@/modules/admin/cleanup';
import { isCronRequest } from '@/lib/cron';

export async function GET(request: Request) {
  if (!isCronRequest(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  return Response.json(await cleanUp());
}
