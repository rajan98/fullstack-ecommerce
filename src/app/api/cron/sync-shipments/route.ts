/**
 * Ask the courier about parcels with no news for 6 hours, in case a webhook was missed. Run by
 * cron every 2 hours (vercel.json, "0 *\/2 * * *" in UTC; Vercel Hobby only allows daily crons).
 */
import { isCronRequest } from '@/lib/cron';
import { syncShipments } from '@/modules/shipping/tracking';

export async function GET(request: Request) {
  if (!isCronRequest(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  return Response.json(await syncShipments());
}
