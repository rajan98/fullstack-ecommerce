/** Labels and badge colors for order and payment states. */
import type { StatusTone } from '@/components/shared/admin/StatusBadge';
import { config } from '@/config';
import { humanize } from '@/lib/utils';
import type { OrderStatus, PaymentStatus } from './state';

export const ORDER_TONES: Record<OrderStatus, StatusTone> = {
  pending_payment: 'warning',
  confirmed: 'warning',
  processing: 'warning',
  shipped: 'neutral',
  delivered: 'success',
  cancelled: 'danger',
  refunded: 'neutral',
};

export const PAYMENT_TONES: Record<PaymentStatus, StatusTone> = {
  unpaid: 'neutral',
  pending: 'warning',
  paid: 'success',
  failed: 'danger',
  refunded: 'neutral',
  partially_refunded: 'warning',
};

/** Buyer-friendly status, e.g. "Payment pending". */
export const statusLabel = (status: OrderStatus | PaymentStatus) =>
  status === 'pending_payment' ? 'Payment pending' : humanize(status);

export function paymentMethodLabel(provider: string): string {
  if (provider === 'cod') return 'Cash on Delivery';
  if (provider === 'exchange') return 'Exchange';
  return provider === 'razorpay' ? 'Razorpay' : humanize(provider);
}

/** True when a payment method id is one of the configured ones. */
export const isPaymentMethod = (value: string): value is keyof typeof config.payments =>
  value in config.payments;
