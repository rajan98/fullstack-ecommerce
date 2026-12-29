/**
 * Turns a cart into an order. Prices, GST and totals are always computed here from the database;
 * the browser only sends choices.
 */
import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { getEnabledPayments, getPayment } from '@/adapters/payment';
import { config } from '@/config';
import { isEnabled } from '@/config/features';
import type { PaymentMethodId } from '@/config/schema';
import type { CreatePaymentResult, PaymentEvent } from '@/core/ports/payment';
import { ConflictError, UnauthorizedError, ValidationError } from '@/core/errors';
import { db } from '@/db/client';
import {
  orderItems,
  orders,
  paymentEvents,
  payments,
  products,
  productVariants,
} from '@/db/schema';
import { uniqueViolation } from '@/lib/db-helpers';
import { logger } from '@/lib/logger';
import { formatMoney } from '@/lib/money';
import { withoutKeys } from '@/lib/utils';
import { getCartView, validateForCheckout } from '@/modules/cart/service';
import type { CartView } from '@/modules/cart/view';
import { reserveStock } from '@/modules/catalog/stock';
import { CouponError } from '@/modules/coupons/rules';
import { redeemCoupon, validateCoupon, type ValidCoupon } from '@/modules/coupons/service';
import { createAddress } from '@/modules/customers/service';
import { addOrderEvent, GUEST_ACTOR } from '@/modules/orders/events';
import { recordProviderRefund, refundOrder } from '@/modules/orders/refunds';
import * as ordersService from '@/modules/orders/service';
import { getAvailableShippingMethods, parcelFor } from '@/modules/shipping/service';
import { isGstCharged } from '@/modules/tax/engine';
import {
  calculateTotals,
  shippingCharge,
  type PricingLine,
  type ShippingCharge,
  type Totals,
} from './pricing';
import type { CheckoutData, QuoteSelection } from './schemas';

export type CheckoutActor = {
  userId: string | null;
  cartId: string | null;
  couponCode?: string;
};

type OrderLine = PricingLine & {
  productId: string;
  productName: string;
  variantTitle: string;
  color: string | null;
  size: string | null;
  sku: string;
  imageKey: string | null;
  weightGrams: number | null;
};

export type CheckoutQuote = {
  lines: {
    id: string;
    name: string;
    details: string;
    quantity: number;
    amount: number;
    imageUrl: string | null;
    warning: string | null;
    available: boolean;
  }[];
  shippingOptions: { id: string; label: string; price: number; etaDays: number | null }[];
  shippingMethodId: string | null;
  serviceable: boolean | null;
  paymentMethods: {
    id: PaymentMethodId;
    label: string;
    fee: number;
    disabledReason: string | null;
  }[];
  paymentMethod: PaymentMethodId | null;
  totals: Omit<Totals, 'lines' | 'shippingTax' | 'codFeeTax'>;
  pricesIncludeTax: boolean;
  /** The applied code, or why it can't be used. */
  coupon: { code: string; saved: number; error: string | null } | null;
};

/** The buyer's coupon, checked against the lines; null when none applies. */
async function findCoupon(
  code: string | undefined,
  lines: OrderLine[],
  buyer: { userId: string | null; email?: string },
): Promise<{ coupon: ValidCoupon | null; error: string | null }> {
  if (!code || !isEnabled('coupons')) return { coupon: null, error: null };
  try {
    return { coupon: await validateCoupon(code, lines, buyer), error: null };
  } catch (error) {
    if (error instanceof CouponError) return { coupon: null, error: error.message };
    throw error;
  }
}

/** Money the coupon saves, including waived shipping. */
const couponSaving = (coupon: ValidCoupon, totals: Totals, method: ShippingCharge | undefined) =>
  totals.discountTotal +
  (coupon.discount.type === 'free_shipping' && method
    ? shippingCharge(method, totals.subtotal)
    : 0);

/** Product details needed for pricing and the order snapshot, for the buyable lines. */
async function loadLines(view: CartView): Promise<OrderLine[]> {
  const available = view.lines.filter((line) => line.available);
  if (available.length === 0) return [];
  const rows = await db
    .select({
      variantId: productVariants.id,
      variantTitle: productVariants.title,
      sku: productVariants.sku,
      weightGrams: productVariants.weightGrams,
      productId: products.id,
      categoryId: products.categoryId,
      taxClass: products.taxClass,
      productType: products.productType,
      hsnCode: products.hsnCode,
    })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(
      inArray(
        productVariants.id,
        available.map((line) => line.variantId),
      ),
    );
  const byId = new Map(rows.map((row) => [row.variantId, row]));
  return available.map((line) => ({
    ...byId.get(line.variantId)!,
    productName: line.productName,
    color: line.color,
    size: line.size,
    imageKey: line.imageKey,
    unitPrice: line.unitPrice,
    mrp: line.mrp ?? line.unitPrice,
    quantity: line.quantity,
  }));
}

const shippingFor = (lines: OrderLine[], pincode: string | undefined, subtotal: number) =>
  getAvailableShippingMethods({ pincode, parcel: parcelFor(lines), declaredValue: subtotal });

/** Why COD can't be used for this order, or null. */
function codDisabledReason(total: number, codAvailable: boolean | null): string | null {
  const { minOrderValue, maxOrderValue } = config.payments.cod;
  if (codAvailable === false) return 'Not available for this PIN code';
  if (total < minOrderValue) return `Available on orders of ${formatMoney(minOrderValue)} or more`;
  if (maxOrderValue !== undefined && total > maxOrderValue) {
    return `Not available on orders above ${formatMoney(maxOrderValue)}`;
  }
  return null;
}

/** Everything the checkout page shows for the current choices. */
export async function getQuote(
  cartId: string | null,
  selection: QuoteSelection = {},
  buyer: { userId: string | null; couponCode?: string } = { userId: null },
): Promise<CheckoutQuote> {
  const view = await getCartView(cartId);
  const lines = await loadLines(view);
  const shipping = await shippingFor(lines, selection.pincode, view.subtotal);
  const method =
    shipping.options.find((o) => o.id === selection.shippingMethodId) ?? shipping.options[0];
  const { coupon, error: couponError } = await findCoupon(buyer.couponCode, lines, buyer);

  const price = (paymentMethod: PaymentMethodId) =>
    calculateTotals({
      lines,
      shipping: method ?? { amount: 0 },
      discount: coupon?.discount,
      paymentMethod,
      placeOfSupply: selection.stateCode,
      config,
    });
  const codReason = codDisabledReason(price('cod').total, shipping.codAvailable);
  const paymentMethods = getEnabledPayments().map(({ id, label }) => ({
    id,
    label,
    fee: id === 'cod' ? config.payments.cod.fee : 0,
    disabledReason: id === 'cod' ? codReason : null,
  }));
  const usable = paymentMethods.filter((m) => !m.disabledReason);
  const paymentMethod =
    (usable.find((m) => m.id === selection.paymentMethod) ?? usable[0])?.id ?? null;
  const priced = price(paymentMethod ?? 'razorpay');
  const totals = withoutKeys(priced, ['lines', 'shippingTax', 'codFeeTax']);

  return {
    lines: view.lines.map((line) => ({
      id: line.id,
      name: line.productName,
      details: [line.color, line.size].filter(Boolean).join(' · '),
      quantity: line.quantity,
      amount: line.lineTotal,
      imageUrl: line.imageUrl,
      warning: line.warning,
      available: line.available,
    })),
    shippingOptions: shipping.options.map((o) => ({
      id: o.id,
      label: o.label,
      price:
        coupon?.discount.type === 'free_shipping'
          ? 0
          : shippingCharge(o, totals.subtotal - totals.discountTotal),
      etaDays: o.etaDays ?? null,
    })),
    shippingMethodId: method?.id ?? null,
    serviceable: shipping.serviceable,
    paymentMethods,
    paymentMethod,
    totals,
    pricesIncludeTax: config.tax.pricesIncludeTax,
    coupon: coupon
      ? { code: coupon.code, saved: couponSaving(coupon, priced, method), error: null }
      : couponError
        ? { code: buyer.couponCode!, saved: 0, error: couponError }
        : null,
  };
}

/** Server-side checks and totals for an order about to be placed. */
async function priceOrder(data: CheckoutData, view: CartView, actor: CheckoutActor) {
  const lines = await loadLines(view);
  const { stateCode, postalCode } = data.shippingAddress;
  const shipping = await shippingFor(lines, postalCode, view.subtotal);
  if (!shipping.serviceable) {
    throw new ValidationError('We don’t deliver to this PIN code yet', {
      'shippingAddress.postalCode': ['We don’t deliver to this PIN code yet'],
    });
  }
  const method = shipping.options.find((o) => o.id === data.shippingMethodId);
  if (!method) throw new ValidationError('Choose a delivery method again');
  if (!getEnabledPayments().some((p) => p.id === data.paymentMethod)) {
    throw new ValidationError('This payment method is not available');
  }
  const { coupon, error: couponError } = await findCoupon(actor.couponCode, lines, {
    userId: actor.userId,
    email: data.email,
  });

  const totals = calculateTotals({
    lines,
    shipping: method,
    discount: coupon?.discount,
    paymentMethod: data.paymentMethod,
    placeOfSupply: stateCode,
    config,
  });
  if (data.paymentMethod === 'cod') {
    const reason = codDisabledReason(totals.total, shipping.codAvailable);
    if (reason) throw new ValidationError(`Cash on Delivery: ${reason}`);
  }
  if (totals.total !== data.expectedTotal) {
    if (couponError) throw new ValidationError(couponError);
    throw new ConflictError('Prices or charges changed. Please check the new total.');
  }
  // A code that saves nothing (e.g. shipping is already free) isn't used up.
  const saved = coupon ? couponSaving(coupon, totals, method) : 0;
  const redemption = coupon && saved > 0 ? { id: coupon.id, code: coupon.code, saved } : null;
  return { totals, method, coupon: redemption };
}

async function insertOrder(
  data: CheckoutData,
  actor: { userId: string | null; cartId: string },
  { totals, method, coupon }: Awaited<ReturnType<typeof priceOrder>>,
) {
  const { pendingOrderTtlMinutes } = config.commerce;
  const { shippingAddress, billingAddress } = data;
  return db.transaction(async (tx) => {
    const orderNumber = await ordersService.nextOrderNumber(tx);
    const [order] = await tx
      .insert(orders)
      .values({
        orderNumber,
        checkoutAttemptId: data.attemptId,
        userId: actor.userId,
        cartId: actor.cartId,
        email: data.email,
        phone: data.phone,
        paymentProvider: data.paymentMethod,
        currency: config.localization.currency,
        subtotal: totals.subtotal,
        discountTotal: totals.discountTotal,
        shippingTotal: totals.shippingTotal,
        codFee: totals.codFee,
        taxTotal: totals.taxTotal,
        cgstTotal: totals.cgstTotal,
        sgstTotal: totals.sgstTotal,
        igstTotal: totals.igstTotal,
        total: totals.total,
        couponCode: coupon?.code,
        pricesIncludeTax: config.tax.pricesIncludeTax,
        chargeTaxes: { shipping: totals.shippingTax, codFee: totals.codFeeTax },
        shippingAddress,
        billingAddress,
        shippingMethod: {
          id: method.id,
          label: method.label,
          amount: totals.shippingTotal,
          etaDays: method.etaDays,
        },
        placeOfSupply: shippingAddress.stateCode,
        sellerGstin: isGstCharged(config) ? config.tax.gst.gstin : null,
        customerGstin: data.gstin || null,
        customerNote: data.note || null,
        expiresAt: new Date(Date.now() + pendingOrderTtlMinutes * 60_000),
      })
      .returning({ id: orders.id });
    const orderId = order!.id;

    await tx.insert(orderItems).values(
      totals.lines.map((item) => ({
        orderId,
        productId: item.productId,
        variantId: item.variantId,
        productName: item.productName,
        variantTitle: item.variantTitle,
        color: item.color,
        size: item.size,
        sku: item.sku,
        imageKey: item.imageKey,
        hsnCode: item.hsnCode,
        mrp: item.mrp,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        discountAmount: item.discountAmount,
        taxableValue: item.taxableValue,
        taxRateBps: item.rateBps,
        taxAmount: item.taxAmount,
        cgst: item.cgst,
        sgst: item.sgst,
        igst: item.igst,
        lineTotal: item.lineTotal,
      })),
    );
    await reserveStock(
      tx,
      totals.lines.map((l) => ({
        variantId: l.variantId,
        quantity: l.quantity,
        name: l.productName,
      })),
      orderId,
    );
    if (coupon) {
      await redeemCoupon(tx, coupon.id, {
        orderId,
        userId: actor.userId,
        email: data.email,
        amount: coupon.saved,
      });
    }
    await tx.insert(payments).values({
      orderId,
      provider: data.paymentMethod,
      amount: totals.total,
      currency: config.localization.currency,
    });
    await addOrderEvent(
      {
        orderId,
        type: 'status_changed',
        toStatus: 'pending_payment',
        message: 'Order placed',
        actorId: actor.userId ?? GUEST_ACTOR,
      },
      tx,
    );
    return { id: orderId, orderNumber, total: totals.total };
  });
}

async function findByAttempt(attemptId: string) {
  const [order] = await db
    .select({ id: orders.id, orderNumber: orders.orderNumber })
    .from(orders)
    .where(eq(orders.checkoutAttemptId, attemptId));
  return order ?? null;
}

async function startPayment(
  order: { id: string; orderNumber: string; total: number },
  data: CheckoutData,
): Promise<CreatePaymentResult> {
  const provider = getPayment(data.paymentMethod);
  const result = await provider.createPayment({
    orderId: order.id,
    orderNumber: order.orderNumber,
    amount: order.total,
    currency: config.localization.currency,
    customer: { name: data.shippingAddress.fullName, email: data.email, phone: data.phone },
  });
  await db
    .update(payments)
    .set({
      providerRef: result.providerRef,
      // Kept so the order page can reopen the payment widget.
      raw: result.kind === 'client' ? result.clientPayload : null,
    })
    .where(eq(payments.orderId, order.id));
  return result;
}

async function saveToAddressBook(userId: string, data: CheckoutData) {
  try {
    await createAddress(userId, {
      ...data.shippingAddress,
      label: '',
      gstin: '',
      isDefaultShipping: false,
      isDefaultBilling: false,
    });
  } catch (error) {
    logger.warn('Could not save the checkout address', { error });
  }
}

/** Place the order; stock is reserved until it is paid, cancelled or expires. */
export async function placeOrder(data: CheckoutData, actor: CheckoutActor) {
  if (!actor.userId && !isEnabled('guestCheckout')) {
    throw new UnauthorizedError('Sign in to place your order');
  }
  const repeated = await findByAttempt(data.attemptId);
  if (repeated) return repeated;
  const { cartId } = actor;
  if (!cartId) throw new ValidationError('Your cart is empty');

  // An earlier unpaid attempt from this cart would hold the stock this one needs.
  const pending = await ordersService.findPendingOrderForCart(cartId);
  if (pending) await cancelPendingOrder(pending.id, { message: 'Replaced by a new attempt' });

  const view = await validateForCheckout(cartId);
  const priced = await priceOrder(data, view, actor);
  let order: Awaited<ReturnType<typeof insertOrder>>;
  try {
    order = await insertOrder(data, { userId: actor.userId, cartId }, priced);
  } catch (error) {
    if (uniqueViolation(error)?.includes('checkout_attempt')) {
      return (await findByAttempt(data.attemptId))!;
    }
    throw error;
  }

  let payment: CreatePaymentResult;
  try {
    payment = await startPayment(order, data);
  } catch (error) {
    // Free the attempt id so trying again places a new order.
    await db.update(orders).set({ checkoutAttemptId: randomUUID() }).where(eq(orders.id, order.id));
    await cancelPendingOrder(order.id, { message: 'Cancelled: payment could not be started' });
    throw error;
  }
  if (payment.kind === 'offline') {
    await ordersService.transition(order.id, 'confirmed', { paymentStatus: 'pending' });
  }
  if (actor.userId && data.saveAddress) await saveToAddressBook(actor.userId, data);
  return { id: order.id, orderNumber: order.orderNumber };
}

/** Cancel an unpaid order and put its stock back; does nothing once it is confirmed. */
export async function cancelPendingOrder(
  orderId: string,
  { message, actorId }: { message?: string; actorId?: string | null } = {},
): Promise<boolean> {
  return ordersService.transition(orderId, 'cancelled', {
    from: 'pending_payment',
    message,
    actorId,
  });
}

export async function expireOrders(limit = 100): Promise<number> {
  let cancelled = 0;
  for (const id of await ordersService.listExpiredOrderIds(limit)) {
    if (await cancelPendingOrder(id, { message: 'Cancelled: not paid in time' })) cancelled += 1;
  }
  return cancelled;
}

async function findPaymentByRef(provider: string, providerRef: string) {
  const [payment] = await db
    .select()
    .from(payments)
    .where(and(eq(payments.provider, provider), eq(payments.providerRef, providerRef)));
  return payment ?? null;
}

/** Confirm the order a provider says was paid. Safe to call more than once. */
export async function markPaymentSucceeded({
  provider,
  providerRef,
  paymentId,
  amount,
}: {
  provider: PaymentMethodId;
  providerRef: string;
  paymentId: string;
  amount?: number;
}): Promise<void> {
  const payment = await findPaymentByRef(provider, providerRef);
  if (!payment) {
    logger.warn('Payment for an unknown order', { provider, providerRef });
    return;
  }
  if (amount !== undefined && amount !== payment.amount) {
    logger.error('Paid amount does not match the order', { provider, providerRef, amount });
    return;
  }
  if (payment.status === 'refunded' || payment.status === 'partially_refunded') return;
  // Mark it paid once. A retry after a failure below carries on to confirm the order.
  const [recorded] = await db
    .update(payments)
    .set({ status: 'succeeded', providerPaymentId: paymentId })
    .where(and(eq(payments.id, payment.id), inArray(payments.status, ['pending', 'failed'])))
    .returning({ id: payments.id });
  if (recorded) {
    await addOrderEvent({
      orderId: payment.orderId,
      type: 'payment',
      message: `Payment of ${formatMoney(payment.amount)} received (${paymentId})`,
    });
  }
  const confirmed = await ordersService.transition(payment.orderId, 'confirmed', {
    from: 'pending_payment',
    paymentStatus: 'paid',
  });
  if (confirmed) return;

  const order = await ordersService.getOrder(payment.orderId);
  if (order.status === 'cancelled') {
    await db.update(orders).set({ paymentStatus: 'paid' }).where(eq(orders.id, order.id));
    try {
      await refundOrder(order.id, { reason: 'Paid after the order was cancelled' });
    } catch (error) {
      logger.error('Could not refund a payment for a cancelled order; refund it in the admin', {
        order: order.orderNumber,
        error,
      });
    }
  }
}

/** Confirm an order from Razorpay Checkout's signed success callback. */
export async function confirmRazorpayPayment(orderId: string, payload: unknown): Promise<void> {
  const { providerRef, paymentId } = await getPayment('razorpay').verifyClientPayment!(payload);
  const payment = await findPaymentByRef('razorpay', providerRef);
  if (payment?.orderId !== orderId) throw new ValidationError('This payment is for another order');
  await markPaymentSucceeded({ provider: 'razorpay', providerRef, paymentId });
}

/** A failed attempt; the order stays open so the buyer can retry. */
export async function markPaymentFailed(provider: PaymentMethodId, providerRef: string) {
  const payment = await findPaymentByRef(provider, providerRef);
  if (!payment) return;
  await db
    .update(payments)
    .set({ status: 'failed' })
    .where(and(eq(payments.id, payment.id), eq(payments.status, 'pending')));
  const [open] = await db
    .update(orders)
    .set({ paymentStatus: 'failed' })
    .where(and(eq(orders.id, payment.orderId), eq(orders.status, 'pending_payment')))
    .returning({ id: orders.id });
  if (open) {
    await addOrderEvent({ orderId: open.id, type: 'payment', message: 'A payment attempt failed' });
  }
}

/** Apply a verified webhook event once. */
export async function processPaymentEvent(
  provider: PaymentMethodId,
  event: PaymentEvent,
): Promise<'processed' | 'duplicate' | 'ignored'> {
  if (event.type === 'ignored') return 'ignored';
  const id = `${provider}:${event.eventId}`;
  await db.insert(paymentEvents).values({ id, provider, type: event.type }).onConflictDoNothing();
  const unprocessed = and(eq(paymentEvents.id, id), isNull(paymentEvents.processedAt));
  const [row] = await db.select({ id: paymentEvents.id }).from(paymentEvents).where(unprocessed);
  if (!row) return 'duplicate';

  switch (event.type) {
    case 'payment.succeeded':
      await markPaymentSucceeded({ provider, ...event });
      break;
    case 'payment.failed':
    case 'payment.expired':
      await markPaymentFailed(provider, event.providerRef);
      break;
    case 'refund.succeeded': {
      const payment = await findPaymentByRef(provider, event.providerRef);
      if (payment) {
        await recordProviderRefund(payment.orderId, {
          refundRef: event.refundId,
          amount: event.amount,
        });
      }
      break;
    }
  }
  await db.update(paymentEvents).set({ processedAt: new Date() }).where(unprocessed);
  return 'processed';
}
