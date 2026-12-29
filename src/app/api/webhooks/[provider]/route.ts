/**
 * Payment provider webhooks. The adapter verifies the signature; events are applied once.
 * Configure the URL /api/webhooks/razorpay in the Razorpay dashboard.
 */
import { revalidateTag } from 'next/cache';
import { getPayment } from '@/adapters/payment';
import { PAYMENT_METHOD_IDS, type PaymentMethodId } from '@/config/schema';
import { AppError } from '@/core/errors';
import { tags } from '@/lib/cache-tags';
import { logger } from '@/lib/logger';
import { processPaymentEvent } from '@/modules/checkout/service';

const isProvider = (id: string): id is PaymentMethodId =>
  (PAYMENT_METHOD_IDS as readonly string[]).includes(id);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  const { provider } = await params;
  if (!isProvider(provider)) return Response.json({ error: 'Unknown provider' }, { status: 404 });

  let event;
  try {
    event = await getPayment(provider).parseWebhook(request);
  } catch (error) {
    logger.warn('Rejected a payment webhook', { provider, error });
    const status = error instanceof AppError ? error.status : 400;
    return Response.json({ error: 'Invalid webhook' }, { status });
  }

  // Errors here return 500, so the provider delivers the event again.
  const result = await processPaymentEvent(provider, event);
  if (result === 'processed') revalidateTag(tags.catalog, { expire: 0 });
  return Response.json({ result });
}
