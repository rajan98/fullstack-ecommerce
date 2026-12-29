/**
 * Payment providers (specs §6.2). Business code uses getPayment(id); vendor code lives in
 * src/adapters/payment. Amounts are paise.
 */
import type { PaymentMethodId } from '@/config/schema';

export type CreatePaymentInput = {
  orderId: string;
  orderNumber: string;
  amount: number;
  currency: string;
  customer: { name: string; email: string; phone: string };
};

export type CreatePaymentResult =
  /** Paid in a browser widget (Razorpay Checkout.js). */
  | { kind: 'client'; providerRef: string; clientPayload: unknown }
  /** Paid on the provider's page (Stripe, P14). */
  | { kind: 'redirect'; url: string; providerRef: string }
  /** Collected later (cash on delivery). */
  | { kind: 'offline'; providerRef: null };

export type PaymentEvent =
  | {
      type: 'payment.succeeded';
      eventId: string;
      providerRef: string;
      paymentId: string;
      amount: number;
    }
  | {
      type: 'refund.succeeded';
      eventId: string;
      providerRef: string;
      paymentId: string;
      refundId: string;
      amount: number;
    }
  | {
      type: 'payment.failed' | 'payment.expired';
      eventId: string;
      providerRef: string;
      paymentId?: string;
    }
  | { type: 'ignored'; eventId: string };

export interface PaymentProvider {
  readonly id: PaymentMethodId;
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  /** Verify the browser callback signature; throws when it doesn't match. */
  verifyClientPayment?(payload: unknown): Promise<{ providerRef: string; paymentId: string }>;
  /** MUST verify the signature and throw when it is invalid. */
  parseWebhook(request: Request): Promise<PaymentEvent>;
  /** The same idempotency key never refunds twice, so a timed-out call can be retried. */
  refund(input: {
    paymentId?: string;
    amount: number;
    idempotencyKey: string;
  }): Promise<{ refundRef: string }>;
}
