import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createCodPayment } from '../../src/adapters/payment/cod';
import { createRazorpayPayment } from '../../src/adapters/payment/razorpay';
import { describePaymentContract } from './payment.contract';

const razorpayOptions = {
  keyId: process.env.RAZORPAY_KEY_ID ?? 'rzp_test_key',
  keySecret: process.env.RAZORPAY_KEY_SECRET ?? 'test_secret',
  webhookSecret: 'webhook_secret',
  brand: { name: 'ShopNest', logoUrl: 'http://localhost/logo.svg', color: '#111111' },
};

describePaymentContract('cod', createCodPayment);

// Creates real orders, so it only runs with Razorpay test keys.
describe.skipIf(!process.env.RAZORPAY_KEY_ID?.startsWith('rzp_test_'))('razorpay (test mode)', () =>
  describePaymentContract('razorpay', () => createRazorpayPayment(razorpayOptions)),
);

describe('razorpay signatures', () => {
  const razorpay = createRazorpayPayment({ ...razorpayOptions, keySecret: 'test_secret' });
  // Hex HMAC-SHA256 of "order_abc|pay_xyz" with key "test_secret".
  const clientSignature = 'a734976b4a9aa4403181acd25d87b09ad8cb31f7d73be91e2bb9eb5c517ca319';

  it('accepts a correct checkout signature', async () => {
    await expect(
      razorpay.verifyClientPayment!({
        razorpay_order_id: 'order_abc',
        razorpay_payment_id: 'pay_xyz',
        razorpay_signature: clientSignature,
      }),
    ).resolves.toEqual({ providerRef: 'order_abc', paymentId: 'pay_xyz' });
  });

  it.each(['pay_other', 'pay_xyz2'])('rejects a signature for another payment (%s)', async (id) => {
    await expect(
      razorpay.verifyClientPayment!({
        razorpay_order_id: 'order_abc',
        razorpay_payment_id: id,
        razorpay_signature: clientSignature,
      }),
    ).rejects.toThrow('verification failed');
  });

  const webhook = (event: string, secret = 'webhook_secret') => {
    const body = JSON.stringify({
      event,
      payload: { payment: { entity: { id: 'pay_1', order_id: 'order_1', amount: 5000 } } },
    });
    return new Request('http://localhost/api/webhooks/razorpay', {
      method: 'POST',
      body,
      headers: {
        'x-razorpay-signature': createHmac('sha256', secret).update(body).digest('hex'),
        'x-razorpay-event-id': 'evt_1',
      },
    });
  };

  it.each([
    ['payment.captured', 'payment.succeeded'],
    ['order.paid', 'payment.succeeded'],
    ['payment.failed', 'payment.failed'],
    ['payment.authorized', 'ignored'],
  ])('maps %s to %s', async (event, type) => {
    await expect(razorpay.parseWebhook(webhook(event))).resolves.toMatchObject({
      type,
      eventId: 'evt_1',
    });
  });

  it('rejects a webhook signed with another secret', async () => {
    await expect(razorpay.parseWebhook(webhook('payment.captured', 'nope'))).rejects.toThrow(
      'verification failed',
    );
  });
});
