/**
 * Courier tracking webhook for the configured shipping provider. In Shiprocket → Settings → API →
 * Webhooks, use https://<domain>/api/webhooks/shipping with SHIPROCKET_WEBHOOK_TOKEN (sent as
 * x-api-key). The path must not contain "shiprocket", "sr" or "kr": Shiprocket rejects it.
 */
import { getShipping } from '@/adapters/shipping';
import { AppError } from '@/core/errors';
import { logger } from '@/lib/logger';
import { applyTrackingUpdate } from '@/modules/shipping/tracking';

export async function POST(request: Request) {
  const shipping = getShipping();
  if (!shipping.automated) {
    return Response.json({ error: 'No courier service is connected' }, { status: 404 });
  }
  let update;
  try {
    update = shipping.parseWebhook(await request.text(), request.headers);
  } catch (error) {
    logger.warn('Rejected a shipping webhook', { error });
    const status = error instanceof AppError ? error.status : 400;
    return Response.json({ error: 'Invalid webhook' }, { status });
  }
  if (!update) return Response.json({ result: 'ignored' });
  return Response.json({ result: await applyTrackingUpdate(update) });
}
