/** Payment factory. Which methods are offered comes from config.payments (key order = display). */
import 'server-only';
import { config } from '@/config';
import { env } from '@/config/env';
import type { PaymentMethodId } from '@/config/schema';
import type { PaymentProvider } from '@/core/ports/payment';
import { AppError } from '@/core/errors';
import { absoluteUrl } from '@/lib/utils';
import { createCodPayment } from './cod';
import { createRazorpayPayment } from './razorpay';

const instances = new Map<PaymentMethodId, PaymentProvider>();

function create(id: PaymentMethodId): PaymentProvider {
  switch (id) {
    case 'cod':
      return createCodPayment();
    case 'razorpay': {
      const { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET } = env;
      if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET || !RAZORPAY_WEBHOOK_SECRET) {
        throw new AppError('PAYMENT_PROVIDER', 'Online payment is not set up', 503);
      }
      return createRazorpayPayment({
        keyId: RAZORPAY_KEY_ID,
        keySecret: RAZORPAY_KEY_SECRET,
        webhookSecret: RAZORPAY_WEBHOOK_SECRET,
        brand: {
          name: config.site.name,
          logoUrl: absoluteUrl(config.site.logo.light),
          color: config.theme.colors.primary,
        },
      });
    }
    default:
      throw new AppError('PAYMENT_PROVIDER', `"${id}" payments are not available yet`, 503);
  }
}

/** Provider for an id (also disabled ones, so old orders can still get webhooks and refunds). */
export function getPayment(id: PaymentMethodId): PaymentProvider {
  let provider = instances.get(id);
  if (!provider) {
    provider = create(id);
    instances.set(id, provider);
  }
  return provider;
}

/** Enabled methods in display order, with their checkout labels. */
export function getEnabledPayments(): { id: PaymentMethodId; label: string }[] {
  return (Object.keys(config.payments) as PaymentMethodId[])
    .filter((id) => config.payments[id].enabled)
    .map((id) => ({ id, label: config.payments[id].label }));
}
