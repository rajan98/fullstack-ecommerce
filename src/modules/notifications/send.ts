/** Auth and order emails. Failures are logged, never thrown into the request. */
import 'server-only';
import { createElement } from 'react';
import { getEmail } from '@/adapters/email';
import { getStorage } from '@/adapters/storage';
import { config } from '@/config';
import type { SendEmailInput } from '@/core/ports/email';
import { AdminNewOrder } from '@/emails/AdminNewOrder';
import { BackInStock, type BackInStockProps } from '@/emails/BackInStock';
import { ContactMessage, type ContactMessageProps } from '@/emails/ContactMessage';
import { NewsletterConfirm, type NewsletterConfirmProps } from '@/emails/NewsletterConfirm';
import { OrderConfirmation, type OrderEmailProps } from '@/emails/OrderConfirmation';
import { OrderUpdate } from '@/emails/OrderUpdate';
import { ResetPassword } from '@/emails/ResetPassword';
import { VerifyEmail } from '@/emails/VerifyEmail';
import { logger } from '@/lib/logger';
import { formatMoney } from '@/lib/money';
import { priceSummary } from '@/lib/price-summary';
import { absoluteUrl } from '@/lib/utils';
import type { OrderWithItems } from '@/modules/orders/service';

/** True when the provider accepted the message. */
async function deliver(kind: string, message: SendEmailInput): Promise<boolean> {
  try {
    await getEmail().send(message);
    return true;
  } catch (error) {
    logger.error(`Could not send ${kind} email`, { error });
    return false;
  }
}

type AuthEmail = { to: string; name: string; url: string };

/** Link that confirms a new account's email address. */
export async function sendVerificationEmail({ to, name, url }: AuthEmail): Promise<void> {
  await deliver('verification', {
    to,
    subject: `Verify your email for ${config.site.name}`,
    react: createElement(VerifyEmail, { name, url }),
  });
}

/** Link that lets the user choose a new password. */
export async function sendPasswordResetEmail({ to, name, url }: AuthEmail): Promise<void> {
  await deliver('password reset', {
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

/** Account holders see the order in their account; guests find it with their email or mobile. */
function orderUrl(order: { userId: string | null; orderNumber: string }) {
  return absoluteUrl(
    order.userId
      ? `/account/orders/${order.orderNumber}`
      : `/orders/lookup?order=${order.orderNumber}`,
  );
}

export function sendOrderConfirmation(order: OrderWithItems) {
  return deliver('order confirmation', {
    to: order.email,
    subject: `Your ${config.site.name} order ${order.orderNumber} is confirmed`,
    react: createElement(OrderConfirmation, {
      ...orderEmailData(order),
      placedAt: order.placedAt,
      name: order.shippingAddress.fullName,
      orderUrl: orderUrl(order),
    }),
  });
}

/** A short "something changed on your order" email. */
function sendOrderUpdate(
  order: OrderWithItems,
  kind: string,
  heading: string,
  lines: string[],
  { button = 'View order', url = orderUrl(order), withItems = false } = {},
) {
  return deliver(kind, {
    to: order.email,
    subject: `${heading} · ${config.site.name} order ${order.orderNumber}`,
    react: createElement(OrderUpdate, {
      heading,
      name: order.shippingAddress.fullName,
      lines,
      button: { label: button, url },
      items: withItems ? orderEmailData(order).items : undefined,
    }),
  });
}

export function sendOrderShipped(
  order: OrderWithItems,
  shipment: { carrier: string; awb: string; trackingUrl: string | null },
) {
  const exchange = order.paymentProvider === 'exchange';
  return sendOrderUpdate(
    order,
    'shipped',
    exchange ? 'Your exchange is on its way' : 'Your order is on its way',
    [`Courier: ${shipment.carrier}`, `Tracking number: ${shipment.awb}`],
    {
      button: shipment.trackingUrl ? 'Track parcel' : 'View order',
      url: shipment.trackingUrl ?? orderUrl(order),
      withItems: true,
    },
  );
}

export function sendOrderDelivered(order: OrderWithItems) {
  const { returns } = config.features;
  const { windowDays } = config.featureOptions.returns;
  return sendOrderUpdate(order, 'delivered', 'Your order was delivered', [
    returns
      ? `Not the right fit? You can return or exchange it within ${windowDays} days.`
      : 'We hope you love it.',
  ]);
}

export function sendOrderCancelled(order: OrderWithItems) {
  const paid = order.paymentProvider !== 'exchange' && order.paymentStatus !== 'pending';
  return sendOrderUpdate(order, 'cancellation', 'Your order was cancelled', [
    `Order ${order.orderNumber} has been cancelled.`,
    ...(paid ? ['Your money is refunded to the original payment method.'] : []),
  ]);
}

export function sendRefundProcessed(
  order: OrderWithItems,
  { amount, creditNoteNumber }: { amount: number; creditNoteNumber?: string },
) {
  return sendOrderUpdate(order, 'refund', 'Your refund is on its way', [
    `We refunded ${formatMoney(amount)} for order ${order.orderNumber}.`,
    order.paymentProvider === 'cod'
      ? 'It was sent by bank transfer.'
      : 'It reaches your original payment method in 5–7 business days.',
    ...(creditNoteNumber ? [`Credit note: ${creditNoteNumber}`] : []),
  ]);
}

export function sendReturnUpdate(order: OrderWithItems, heading: string, lines: string[]) {
  return sendOrderUpdate(order, 'return', heading, lines);
}

/** Tell the store that a parcel needs a person (booking failed, coming back…). */
export async function notifyAdminsShipmentProblem(order: OrderWithItems, problem: string) {
  const to = config.notifications.adminEmails;
  if (to.length === 0) return;
  await deliver('shipment alert', {
    to,
    subject: `Shipping problem on order ${order.orderNumber}`,
    react: createElement(OrderUpdate, {
      heading: `Order ${order.orderNumber} needs attention`,
      name: 'there',
      lines: [problem],
      button: { label: 'Open order', url: absoluteUrl(`/admin/orders/${order.id}`) },
    }),
  });
}

export function sendBackInStock({ to, ...props }: BackInStockProps & { to: string }) {
  return deliver('back in stock', {
    to,
    subject: `${props.productName} is back in stock at ${config.site.name}`,
    react: createElement(BackInStock, props),
  });
}

export function sendNewsletterConfirmation({
  to,
  ...props
}: NewsletterConfirmProps & { to: string }) {
  return deliver('newsletter confirmation', {
    to,
    subject: `Confirm your subscription to ${config.site.name}`,
    react: createElement(NewsletterConfirm, props),
  });
}

export function sendContactMessage(props: ContactMessageProps) {
  const admins = config.notifications.adminEmails;
  return deliver('contact message', {
    to: admins.length ? admins : config.contact.email,
    replyTo: props.email,
    subject: `Contact form: ${props.subject}`,
    react: createElement(ContactMessage, props),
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
