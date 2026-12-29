/** Cash on delivery: nothing to charge online; refunds are settled by hand. */
import type { PaymentProvider } from '@/core/ports/payment';
import { AppError } from '@/core/errors';

export function createCodPayment(): PaymentProvider {
  return {
    id: 'cod',
    async createPayment() {
      return { kind: 'offline', providerRef: null };
    },
    async parseWebhook() {
      throw new AppError('NO_WEBHOOKS', 'Cash on delivery has no webhooks', 404);
    },
    async refund() {
      return { refundRef: 'manual' };
    },
  };
}
