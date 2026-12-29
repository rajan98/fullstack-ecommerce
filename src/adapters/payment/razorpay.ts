/**
 * Razorpay over its REST API (specs §6.2). Orders, signature checks, webhooks and refunds.
 * Test mode uses rzp_test_ keys; the code is the same for live keys.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { AppError } from '@/core/errors';
import type { PaymentEvent, PaymentProvider } from '@/core/ports/payment';

const API = 'https://api.razorpay.com/v1';

export type RazorpayOptions = {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
  brand: { name: string; logoUrl: string; color: string };
};

/** What the browser needs to open Razorpay Checkout. */
export type RazorpayClientPayload = {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  image: string;
  prefill: { name: string; email: string; contact: string };
  theme: { color: string };
};

const clientPayment = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

const entity = z.object({
  entity: z.object({
    id: z.string(),
    amount: z.number().int(),
    order_id: z.string().nullish(),
    payment_id: z.string().nullish(),
  }),
});

const webhookBody = z.object({
  event: z.string(),
  payload: z.object({ payment: entity.optional(), refund: entity.optional() }),
});

const hmac = (secret: string, message: string) =>
  createHmac('sha256', secret).update(message).digest('hex');

function matches(expected: string, received: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}

const invalidSignature = () =>
  new AppError('INVALID_SIGNATURE', 'Payment signature verification failed');

function toEvent(eventId: string, { event, payload }: z.infer<typeof webhookBody>): PaymentEvent {
  const payment = payload.payment?.entity;
  const providerRef = payment?.order_id;
  if (!payment || !providerRef) return { type: 'ignored', eventId };
  const paid = { eventId, providerRef, paymentId: payment.id };

  switch (event) {
    case 'payment.captured':
    case 'order.paid':
      return { type: 'payment.succeeded', ...paid, amount: payment.amount };
    case 'payment.failed':
      return { type: 'payment.failed', ...paid };
    case 'refund.processed':
      return payload.refund
        ? {
            type: 'refund.succeeded',
            ...paid,
            refundId: payload.refund.entity.id,
            amount: payload.refund.entity.amount,
          }
        : { type: 'ignored', eventId };
    default:
      return { type: 'ignored', eventId };
  }
}

export function createRazorpayPayment(options: RazorpayOptions): PaymentProvider {
  const { keyId, keySecret, webhookSecret, brand } = options;

  async function post<T>(
    path: string,
    body: unknown,
    headers: Record<string, string> = {},
  ): Promise<T> {
    const response = await fetch(`${API}${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      const error = (await response.json().catch(() => null)) as {
        error?: { description?: string };
      } | null;
      console.error(`Razorpay ${path} failed (${response.status}):`, error?.error?.description);
      throw new AppError('PAYMENT_PROVIDER', 'The payment service is unavailable. Try again.', 502);
    }
    return response.json() as Promise<T>;
  }

  return {
    id: 'razorpay',

    async createPayment({ orderId, orderNumber, amount, currency, customer }) {
      const order = await post<{ id: string }>('/orders', {
        amount,
        currency,
        receipt: orderNumber,
        notes: { orderId },
      });
      const clientPayload: RazorpayClientPayload = {
        key: keyId,
        order_id: order.id,
        amount,
        currency,
        name: brand.name,
        image: brand.logoUrl,
        prefill: { name: customer.name, email: customer.email, contact: customer.phone },
        theme: { color: brand.color },
      };
      return { kind: 'client', providerRef: order.id, clientPayload };
    },

    async verifyClientPayment(payload) {
      const parsed = clientPayment.safeParse(payload);
      if (!parsed.success) throw invalidSignature();
      const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
      const expected = hmac(keySecret, `${razorpay_order_id}|${razorpay_payment_id}`);
      if (!matches(expected, razorpay_signature)) throw invalidSignature();
      return { providerRef: razorpay_order_id, paymentId: razorpay_payment_id };
    },

    async parseWebhook(request) {
      const raw = await request.text();
      const signature = request.headers.get('x-razorpay-signature') ?? '';
      if (!matches(hmac(webhookSecret, raw), signature)) throw invalidSignature();
      const body = webhookBody.parse(JSON.parse(raw));
      // Redeliveries keep the same event id; the body hash covers a missing header.
      const eventId = request.headers.get('x-razorpay-event-id') ?? hmac(webhookSecret, raw);
      return toEvent(eventId, body);
    },

    async refund({ paymentId, amount, idempotencyKey }) {
      if (!paymentId) throw new AppError('PAYMENT_PROVIDER', 'No Razorpay payment to refund');
      const refund = await post<{ id: string }>(
        `/payments/${encodeURIComponent(paymentId)}/refund`,
        { amount },
        { 'X-Refund-Idempotency': idempotencyKey },
      );
      return { refundRef: refund.id };
    },
  };
}
