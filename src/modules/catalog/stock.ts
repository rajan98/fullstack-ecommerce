/** Stock taken and returned by orders, recorded as inventory movements. */
import 'server-only';
import { eq, sql } from 'drizzle-orm';
import { config } from '@/config';
import { OutOfStockError } from '@/core/errors';
import type { Tx } from '@/db/client';
import { inventoryMovements, productVariants } from '@/db/schema';
import { decrementIfAvailable } from '@/lib/db-helpers';

export type StockLine = { variantId: string; quantity: number; name: string };

/** Variants are updated in id order so two orders can't deadlock each other. */
const inLockOrder = <T extends { variantId: string }>(lines: T[]) =>
  [...lines].sort((a, b) => a.variantId.localeCompare(b.variantId));

/** Take stock for an order; throws OutOfStockError, which rolls the order back. */
export async function reserveStock(tx: Tx, lines: StockLine[], orderId: string) {
  for (const line of inLockOrder(lines)) {
    if (!(await decrementIfAvailable(tx, line.variantId, line.quantity))) {
      throw new OutOfStockError(`Sorry, ${line.name} just sold out. Update your cart.`);
    }
  }
  await tx.insert(inventoryMovements).values(
    lines.map((line) => ({
      variantId: line.variantId,
      delta: -line.quantity,
      reason: 'sale' as const,
      reference: orderId,
    })),
  );
}

/** Put an order's stock back (cancellation or returned items). */
export async function releaseStock(
  tx: Tx,
  lines: { variantId: string; quantity: number }[],
  orderId: string,
  reason: 'cancel' | 'return' = 'cancel',
) {
  if (lines.length === 0) return;
  if (config.commerce.inventory.trackStock) {
    for (const line of inLockOrder(lines)) {
      await tx
        .update(productVariants)
        .set({ stock: sql`${productVariants.stock} + ${line.quantity}` })
        .where(eq(productVariants.id, line.variantId));
    }
  }
  await tx.insert(inventoryMovements).values(
    lines.map((line) => ({
      variantId: line.variantId,
      delta: line.quantity,
      reason,
      reference: orderId,
    })),
  );
}
