/** Auth and order emails. Failures are logged, never thrown into the request. */
import 'server-only';
import { createElement } from 'react';
import { getEmail } from '@/adapters/email';
import { getStorage } from '@/adapters/storage';
import { config } from '@/config';
import type { SendEmailInput } from '@/core/ports/email';
import { AdminNewOrder } from '@/emails/AdminNewOrder';
import { OrderConfirmation, type OrderEmailProps } from '@/emails/OrderConfirmation';
import { ResetPassword } from '@/emails/ResetPassword';
import { VerifyEmail } from '@/emails/VerifyEmail';
import { logger } from '@/lib/logger';
import { formatMoney } from '@/lib/money';
import { priceSummary } from '@/lib/price-summary';
import { absoluteUrl } from '@/lib/utils';
import type { OrderWithItems } from '@/modules/orders/service';

async function deliver(kind: string, message: SendEmailInput) {
  try {
    await getEmail().send(message);
  } catch (error) {
    logger.error(`Could not send ${kind} email`, { error });
  }
}

type AuthEmail = { to: string; name: string; url: string };

/** Link that confirms a new account's email address. */
export function sendVerificationEmail({ to, name, url }: AuthEmail) {
  return deliver('verification', {
    to,
    subject: `Verify your email for ${config.site.name}`,
    react: createElement(VerifyEmail, { name, url }),
  });
}

/** Link that lets the user choose a new password. */
export function sendPasswordResetEmail({ to, name, url }: AuthEmail) {
  return deliver('password reset', {
    to,
    subject: `Reset your ${config.site.name} password`,
    react: createElement(ResetPassword, { name, url }),
  });
}

function orderEmailData(order: OrderWithItems) {
  return {
    orderNumber: order.orderNumber,
    address: order.shippingAddress,
    items: order.items.map((item) => ({
      id: item.id,
      name: item.productName,
      details: [item.color, item.size].filter(Boolean).join(' · '),
      quantity: item.quantity,
      amount: item.unitPrice * item.quantity,
      imageUrl: item.imageKey ? absoluteUrl(getStorage().getPublicUrl(item.imageKey)) : null,
    })),
    summary: priceSummary(order),
    paymentNote:
      order.paymentProvider === 'cod'
        ? `Please keep ${formatMoney(order.total)} ready to pay on delivery.`
        : `Payment of ${formatMoney(order.total)} received.`,
  } satisfies Partial<OrderEmailProps>;
}

export function sendOrderConfirmation(order: OrderWithItems) {
  return deliver('order confirmation', {
    to: order.email,
    subject: `Your ${config.site.name} order ${order.orderNumber} is confirmed`,
    react: createElement(OrderConfirmation, {
      ...orderEmailData(order),
      placedAt: order.placedAt,
      name: order.shippingAddress.fullName,
      orderUrl: order.userId ? absoluteUrl(`/checkout/success?order=${order.orderNumber}`) : null,
    }),
  });
}

export async function notifyAdminsNewOrder(order: OrderWithItems) {
  const to = config.notifications.adminEmails;
  if (to.length === 0) return;
  await deliver('new order alert', {
    to,
    subject: `New order ${order.orderNumber} (${formatMoney(order.total)})`,
    react: createElement(AdminNewOrder, {
      ...orderEmailData(order),
      contact: `${order.email} · ${order.phone}`,
    }),
  });
}
