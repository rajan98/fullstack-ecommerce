/**
 * Refunds and credit notes. The order row is locked while the gateway is called, so two clicks
 * can't refund twice; the idempotency key covers a retry after a timeout.
 */
import 'server-only';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { getPayment } from '@/adapters/payment';
import type { PaymentMethodId } from '@/config/schema';
import { ConflictError, NotFoundError, ValidationError } from '@/core/errors';
import { db, type Tx } from '@/db/client';
import { creditNotes, orderEvents, orders, payments } from '@/db/schema';
import { nextDocumentNumber } from '@/lib/db-helpers';
import { formatMoney } from '@/lib/money';
import { sendRefundProcessed } from '@/modules/notifications/send';
import { reverseTax, type TaxedComponent } from '@/modules/tax/engine';
import { addOrderEvent } from './events';
import { itemComponents, remainingLines } from './invoice';
import { logEmail } from './notify';
import { getOrder, transition, type Order, type OrderWithItems } from './service';

export type RefundInput = {
  /** Paise; the whole remaining amount when neither this nor `items` is given. */
  amount?: number;
  /** Refund specific units instead of an amount. */
  items?: { orderItemId: string; quantity: number }[];
  includeShipping?: boolean;
  reason: string;
  /** Bank transfer reference for cash on delivery refunds. */
  utr?: string;
  returnRequestId?: string;
  actorId?: string | null;
  /** Runs under the order lock before any money moves. */
  check?: (tx: Tx) => Promise<void>;
  /** Writes that must commit together with the refund. */
  apply?: (tx: Tx, amount: number) => Promise<void>;
};

/** Every line credited so far. */
export async function creditedLines(orderId: string, executor: typeof db | Tx = db) {
  const notes = await executor
    .select({ lines: creditNotes.lines })
    .from(creditNotes)
    .where(eq(creditNotes.orderId, orderId));
  return notes.flatMap((note) => note.lines);
}

/** What can still be refunded pro-rata: every line with value left. */
async function creditable(tx: Tx, order: OrderWithItems) {
  return remainingLines(order, await creditedLines(order.id, tx)).filter((l) => l.lineTotal > 0);
}

const total = (lines: { lineTotal: number }[]) => lines.reduce((sum, l) => sum + l.lineTotal, 0);

async function paidPayment(tx: Tx, orderId: string) {
  const [payment] = await tx
    .select()
    .from(payments)
    .where(
      and(
        eq(payments.orderId, orderId),
        inArray(payments.status, ['succeeded', 'partially_refunded']),
      ),
    )
    .orderBy(desc(payments.createdAt))
    .limit(1);
  return payment;
}

async function lockOrder(tx: Tx, orderId: string) {
  const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');
  if (!order) throw new NotFoundError('Order not found');
  return order;
}

type Recorded = {
  amount: number;
  components: TaxedComponent[];
  refundRef: string;
  reason: string;
  returnRequestId?: string;
  actorId?: string | null;
};

/** Update the payment, issue the credit note (for invoiced orders) and add the timeline entry. */
async function record(
  tx: Tx,
  order: Order,
  payment: typeof payments.$inferSelect,
  { amount, components, refundRef, reason, returnRequestId, actorId = null }: Recorded,
) {
  const refunded = payment.refundedAmount + amount;
  const full = refunded >= payment.amount;
  await tx
    .update(payments)
    .set({ refundedAmount: refunded, status: full ? 'refunded' : 'partially_refunded' })
    .where(eq(payments.id, payment.id));
  await tx
    .update(orders)
    .set({ paymentStatus: full ? 'refunded' : 'partially_refunded' })
    .where(eq(orders.id, order.id));

  let creditNoteNumber: string | undefined;
  if (order.invoiceNumber) {
    const reversed = reverseTax(components, amount);
    creditNoteNumber = await nextDocumentNumber(tx, 'credit_note');
    await tx.insert(creditNotes).values({
      number: creditNoteNumber,
      orderId: order.id,
      returnRequestId,
      amount,
      taxableValue: reversed.taxableValue,
      taxAmount: reversed.taxAmount,
      cgst: reversed.cgst,
      sgst: reversed.sgst,
      igst: reversed.igst,
      lines: reversed.lines,
      reason,
    });
  }
  const note = creditNoteNumber ? ` (credit note ${creditNoteNumber})` : '';
  await addOrderEvent(
    {
      orderId: order.id,
      type: 'refund',
      message: `Refunded ${formatMoney(amount)}${note}: ${reason}`,
      actorId,
      metadata: { refundRef, amount },
    },
    tx,
  );
  return { creditNoteNumber, full };
}

/** After commit: a fully refunded delivered order becomes "refunded", and the buyer is told. */
async function afterRefund(
  orderId: string,
  amount: number,
  { creditNoteNumber, full }: { creditNoteNumber?: string; full: boolean },
  actorId?: string | null,
) {
  let order = await getOrder(orderId);
  if (full && order.status === 'delivered') {
    await transition(orderId, 'refunded', { actorId });
    order = await getOrder(orderId);
  }
  await logEmail(order, 'refund', sendRefundProcessed(order, { amount, creditNoteNumber }));
}

/** Refund part or all of a paid order through its payment provider. */
export async function refundOrder(orderId: string, input: RefundInput) {
  const order = await getOrder(orderId);
  const result = await db.transaction(async (tx) => {
    const locked = await lockOrder(tx, orderId);
    await input.check?.(tx);
    const payment = await paidPayment(tx, orderId);
    if (!payment) throw new ConflictError('There is no payment to refund');

    const refundable = payment.amount - payment.refundedAmount;
    // Lines left after earlier credit notes, so nothing is credited twice.
    const components = input.items
      ? itemComponents(order, await creditedLines(orderId, tx), input.items, input.includeShipping)
      : await creditable(tx, order);
    const amount = input.items
      ? Math.min(total(components), refundable)
      : (input.amount ?? refundable);
    if (amount <= 0 || amount > refundable) {
      throw new ValidationError(`You can refund up to ${formatMoney(refundable)}`);
    }

    let refundRef = input.utr?.trim();
    if (payment.provider === 'cod') {
      if (!refundRef) throw new ValidationError('Enter the bank transfer (UTR) reference');
    } else {
      ({ refundRef } = await getPayment(payment.provider as PaymentMethodId).refund({
        paymentId: payment.providerPaymentId ?? undefined,
        amount,
        idempotencyKey: `${locked.orderNumber}-${payment.refundedAmount}-${amount}`,
      }));
    }
    const recorded = await record(tx, locked, payment, {
      ...input,
      amount,
      components,
      refundRef: refundRef!,
    });
    await input.apply?.(tx, amount);
    return { ...recorded, amount };
  });
  await afterRefund(orderId, result.amount, result, input.actorId);
  return result;
}

/**
 * Record a refund made outside the app (e.g. in the Razorpay dashboard), so the order and credit
 * notes stay right. Refunds made here are already in the timeline and are skipped.
 */
export async function recordProviderRefund(
  orderId: string,
  { refundRef, amount }: { refundRef: string; amount: number },
): Promise<boolean> {
  const order = await getOrder(orderId);
  const result = await db.transaction(async (tx) => {
    const locked = await lockOrder(tx, orderId);
    const [known] = await tx
      .select({ id: orderEvents.id })
      .from(orderEvents)
      .where(
        and(
          eq(orderEvents.orderId, orderId),
          sql`${orderEvents.metadata}->>'refundRef' = ${refundRef}`,
        ),
      )
      .limit(1);
    const payment = await paidPayment(tx, orderId);
    if (known || !payment) return null;
    return record(tx, locked, payment, {
      amount: Math.min(amount, payment.amount - payment.refundedAmount),
      components: await creditable(tx, order),
      refundRef,
      reason: 'Refunded in the payment dashboard',
    });
  });
  if (!result) return false;
  await afterRefund(orderId, amount, result);
  return true;
}
