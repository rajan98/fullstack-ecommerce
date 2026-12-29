/**
 * The lines of an order as invoiced (items, then shipping and the COD fee when charged) and what
 * is still creditable on them. Pure.
 */
import { ValidationError } from '@/core/errors';
import { withoutKeys } from '@/lib/utils';
import type { TaxAmounts, TaxedComponent } from '@/modules/tax/engine';
import type { OrderWithItems } from './service';

export type InvoiceLine = TaxedComponent & {
  /** Order item id, "shipping" or "cod"; credit note lines keep it. */
  key: string;
  sku: string | null;
  unitPrice: number;
  discount: number;
  taxableValue: number;
  /** Units refunded by item (set on item refunds only). */
  units?: number;
};

/** A line of an earlier credit note. */
export type CreditedLine = {
  key?: string;
  units?: number;
  lineTotal: number;
  taxAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
};

export function invoiceLines(order: OrderWithItems): InvoiceLine[] {
  const charge = (key: string, description: string, tax: TaxAmounts): InvoiceLine[] =>
    tax.lineTotal > 0
      ? [
          {
            ...tax,
            key,
            description,
            hsnCode: null,
            sku: null,
            quantity: 1,
            unitPrice: 0,
            discount: 0,
          },
        ]
      : [];
  return [
    ...order.items.map((item) => ({
      key: item.id,
      description: [item.productName, item.color, item.size].filter(Boolean).join(' · '),
      hsnCode: item.hsnCode,
      sku: item.sku,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discount: item.discountAmount,
      taxableValue: item.taxableValue,
      rateBps: item.taxRateBps,
      lineTotal: item.lineTotal,
      taxAmount: item.taxAmount,
      cgst: item.cgst,
      sgst: item.sgst,
      igst: item.igst,
    })),
    ...charge('shipping', 'Shipping', order.chargeTaxes.shipping),
    ...charge('cod', 'Cash on Delivery fee', order.chargeTaxes.codFee),
  ];
}

const AMOUNTS = ['lineTotal', 'taxAmount', 'cgst', 'sgst', 'igst'] as const;

/** Each invoiced line less what earlier credit notes reversed, with the units left. */
export function remainingLines(order: OrderWithItems, credited: CreditedLine[]) {
  return invoiceLines(order).map((line) => {
    const earlier = credited.filter((c) => c.key === line.key);
    const left = { ...line };
    for (const field of AMOUNTS) {
      left[field] = line[field] - earlier.reduce((sum, c) => sum + c[field], 0);
    }
    const unitsLeft = line.quantity - earlier.reduce((sum, c) => sum + (c.units ?? 0), 0);
    return { ...left, unitsLeft };
  });
}

/** The creditable value of some units, optionally with what's left of shipping and fees. */
export function itemComponents(
  order: OrderWithItems,
  credited: CreditedLine[],
  items: { orderItemId: string; quantity: number }[],
  includeShipping = false,
): InvoiceLine[] {
  if (new Set(items.map((i) => i.orderItemId)).size !== items.length) {
    throw new ValidationError('List each item once');
  }
  const invoiced = invoiceLines(order);
  const remaining = remainingLines(order, credited);
  const units = items.map(({ orderItemId, quantity }) => {
    const index = order.items.findIndex((item) => item.id === orderItemId);
    const line = invoiced[index];
    const left = remaining[index];
    if (!line || !left || quantity < 1) {
      throw new ValidationError('Choose items and quantities from this order');
    }
    if (quantity > left.unitsLeft) {
      throw new ValidationError(`Those units of ${line.description} were already refunded`);
    }
    // The last units take everything left, so rounding never strands a paisa.
    const { unitsLeft, ...rest } = left;
    if (quantity === unitsLeft) return { ...rest, quantity, units: quantity };
    const lineTotal = Math.min(
      Math.round((line.lineTotal * quantity) / line.quantity),
      left.lineTotal,
    );
    const share = (value: number, max: number) =>
      lineTotal === left.lineTotal
        ? max
        : Math.min(Math.round((value * lineTotal) / line.lineTotal), max);
    const taxAmount = share(line.taxAmount, left.taxAmount);
    const cgst = share(line.cgst, left.cgst);
    return {
      ...rest,
      quantity,
      units: quantity,
      lineTotal,
      taxAmount,
      cgst,
      sgst: line.igst ? 0 : Math.min(taxAmount - cgst, left.sgst),
      igst: share(line.igst, left.igst),
    };
  });
  const charges = includeShipping
    ? remaining
        .slice(order.items.length)
        .filter((line) => line.lineTotal > 0)
        .map((line) => withoutKeys(line, ['unitsLeft']))
    : [];
  return [...units, ...charges];
}
