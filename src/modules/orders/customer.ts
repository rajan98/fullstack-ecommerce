/** Buy an order's items again, and guest lookup by order number + email or mobile. */
import 'server-only';
import { AppError } from '@/core/errors';
import { normalizeMobile } from '@/lib/india/validators';
import { addItem } from '@/modules/cart/service';
import { findOrderByNumber, getOrder } from './service';

/** Add what is still buyable to the cart; returns the names of items that couldn't be added. */
export async function reorder(orderId: string, cartId: string) {
  const order = await getOrder(orderId);
  let added = 0;
  const skipped: string[] = [];
  for (const item of order.items) {
    const name = [item.productName, item.size].filter(Boolean).join(' · ');
    if (!item.variantId) {
      skipped.push(name);
      continue;
    }
    try {
      await addItem(cartId, item.variantId, item.quantity);
      added += 1;
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      skipped.push(name);
    }
  }
  return { added, skipped };
}

/** The order only when the email or mobile matches it; null otherwise (no hints which failed). */
export async function findOrderForLookup(orderNumber: string, contact: string) {
  const order = await findOrderByNumber(orderNumber.trim().toUpperCase());
  if (!order) return null;
  const value = contact.trim().toLowerCase();
  const matches = value.includes('@')
    ? order.email.toLowerCase() === value
    : normalizeMobile(contact) === order.phone;
  return matches ? order : null;
}
