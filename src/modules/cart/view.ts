/**
 * Cart view and its totals. Pure and client-safe: the server builds the view with summarize()
 * and the UI applies optimistic changes with applyChange().
 */
export type CartSize = { variantId: string; size: string; available: boolean };

export type CartLineData = {
  id: string;
  variantId: string;
  slug: string;
  productName: string;
  brand: string | null;
  color: string | null;
  size: string | null;
  imageKey: string | null;
  imageUrl: string | null;
  /** Paise, read live from the variant. */
  unitPrice: number;
  mrp: number | null;
  quantity: number;
  maxQuantity: number;
  available: boolean;
  warning: string | null;
  /** Sizes of the same color, for changing size in place. */
  sizes: CartSize[];
};

export type CartLine = CartLineData & { lineTotal: number };

export type CartView = {
  lines: CartLine[];
  itemCount: number;
  /** Available lines only. */
  subtotal: number;
  mrpTotal: number;
  savings: number;
  warnings: string[];
};

export function summarize(lines: CartLineData[]): CartView {
  const withTotals = lines.map((line) => ({ ...line, lineTotal: line.unitPrice * line.quantity }));
  const available = withTotals.filter((line) => line.available);
  const sum = (amount: (line: CartLine) => number) =>
    available.reduce((total, line) => total + amount(line), 0);
  const subtotal = sum((line) => line.lineTotal);
  const mrpTotal = sum((line) => Math.max(line.mrp ?? 0, line.unitPrice) * line.quantity);

  return {
    lines: withTotals,
    itemCount: withTotals.reduce((total, line) => total + line.quantity, 0),
    subtotal,
    mrpTotal,
    savings: mrpTotal - subtotal,
    warnings: withTotals.flatMap((line) => line.warning ?? []),
  };
}

export type CartChange =
  | { type: 'quantity'; lineId: string; quantity: number }
  | { type: 'remove'; lineId: string }
  | { type: 'size'; lineId: string; variantId: string };

/** What the cart will look like once the server confirms a change. */
export function applyChange(cart: CartView, change: CartChange): CartView {
  const lines = cart.lines.flatMap((line) => {
    if (line.id !== change.lineId) return [line];
    if (change.type === 'remove') return [];
    if (change.type === 'quantity') {
      return change.quantity > 0 ? [{ ...line, quantity: change.quantity, warning: null }] : [];
    }
    const next = line.sizes.find((s) => s.variantId === change.variantId);
    return [{ ...line, variantId: change.variantId, size: next?.size ?? line.size }];
  });
  return summarize(lines);
}
