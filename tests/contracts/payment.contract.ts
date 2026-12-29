/** Behaviour every PaymentProvider must have. Run with describePaymentContract(name, factory). */
import { describe, expect, it } from 'vitest';
import type { PaymentProvider } from '../../src/core/ports/payment';

const input = {
  orderId: '00000000-0000-4000-8000-000000000001',
  orderNumber: 'SN-000001',
  amount: 10000,
  currency: 'INR',
  customer: { name: 'Asha', email: 'asha@example.com', phone: '+919876543210' },
};

export function describePaymentContract(name: string, create: () => PaymentProvider) {
  describe(`${name} payment contract`, () => {
    it('creates a payment the checkout understands', async () => {
      const result = await create().createPayment(input);
      expect(['client', 'redirect', 'offline']).toContain(result.kind);
      expect(result.kind === 'offline').toBe(result.providerRef === null);
    });

    it('rejects unsigned webhooks', async () => {
      const request = new Request('http://localhost/api/webhooks/x', {
        method: 'POST',
        body: JSON.stringify({ event: 'payment.captured', payload: {} }),
      });
      await expect(create().parseWebhook(request)).rejects.toThrow();
    });
  });
}
