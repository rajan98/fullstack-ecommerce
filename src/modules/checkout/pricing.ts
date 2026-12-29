/**
 * Order totals from priced lines, shipping, discount and payment method (specs §11.1). Pure.
 * The server recomputes these for every order; client totals are display only.
 */
import type { PaymentMethodId, SiteConfig } from '@/config/schema';
import {
  calculateChargeTax,
  calculateLineTax,
  resolveTaxClass,
  type TaxAmounts,
} from '@/modules/tax/engine';

type PricingConfig = Pick<SiteConfig, 'tax' | 'catalog' | 'payments'>;

export type PricingLine = {
  variantId: string;
  unitPrice: number;
  mrp: number;
  quantity: number;
  categoryId: string | null;
  taxClass: string | null;
  productType: string;
  hsnCode: string | null;
};

export type Discount = {
  type: 'percent' | 'fixed' | 'free_shipping';
  /** Percent (1–100) or paise. */
  value: number;
  maxDiscount?: number | null;
  appliesToCategoryIds?: string[] | null;
};

export type ShippingCharge = { amount: number; freeOver?: number };

export type PricedLine<L extends PricingLine = PricingLine> = Omit<L, 'taxClass'> &
  TaxAmounts & { taxClass: string; discountAmount: number };

export type Totals<L extends PricingLine = PricingLine> = {
  lines: PricedLine<L>[];
  mrpTotal: number;
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  codFee: number;
  taxTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  total: number;
  shippingTax: TaxAmounts;
  codFeeTax: TaxAmounts;
};

const sum = <T>(items: T[], value: (item: T) => number) =>
  items.reduce((total, item) => total + value(item), 0);

/** Share a discount across lines by weight; largest remainders get the leftover paise. */
export function allocateDiscount(total: number, weights: number[]): number[] {
  const weightSum = sum(weights, (w) => w);
  if (total <= 0 || weightSum <= 0) return weights.map(() => 0);
  const shares = weights.map((w) => Math.floor((total * w) / weightSum));
  let leftover = total - sum(shares, (s) => s);
  const byRemainder = weights
    .map((w, index) => ({ index, remainder: (total * w) % weightSum }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { index } of byRemainder) {
    if (leftover <= 0) break;
    shares[index]! += 1;
    leftover -= 1;
  }
  return shares;
}

/** Shipping amount after the method's free-shipping threshold. */
export function shippingCharge({ amount, freeOver }: ShippingCharge, subtotal: number): number {
  return freeOver !== undefined && subtotal >= freeOver ? 0 : amount;
}

function discountFor(lines: PricingLine[], discount: Discount | null | undefined): number[] {
  const categories = discount?.appliesToCategoryIds;
  const eligible = lines.map((line) =>
    !categories?.length || (line.categoryId !== null && categories.includes(line.categoryId))
      ? line.unitPrice * line.quantity
      : 0,
  );
  if (!discount || discount.type === 'free_shipping') return eligible.map(() => 0);
  const eligibleTotal = sum(eligible, (v) => v);
  const raw =
    discount.type === 'percent'
      ? Math.round((eligibleTotal * discount.value) / 100)
      : discount.value;
  const capped = Math.min(raw, discount.maxDiscount ?? raw, eligibleTotal);
  return allocateDiscount(capped, eligible);
}

export function calculateTotals<L extends PricingLine>({
  lines,
  shipping,
  discount,
  paymentMethod,
  placeOfSupply,
  config,
}: {
  lines: L[];
  shipping: ShippingCharge;
  discount?: Discount | null;
  paymentMethod: PaymentMethodId;
  placeOfSupply?: string | null;
  config: PricingConfig;
}): Totals<L> {
  const discounts = discountFor(lines, discount);
  const priced: PricedLine<L>[] = lines.map((line, i) => {
    const { taxClass, hsnCode } = resolveTaxClass(line, config);
    const discountAmount = discounts[i]!;
    const tax = calculateLineTax({
      unitPrice: line.unitPrice,
      quantity: line.quantity,
      discountAmount,
      taxClass,
      placeOfSupply,
      config,
    });
    return { ...line, ...tax, taxClass, hsnCode, discountAmount };
  });

  const subtotal = sum(lines, (l) => l.unitPrice * l.quantity);
  const discountTotal = sum(priced, (l) => l.discountAmount);
  const shippingTotal =
    discount?.type === 'free_shipping' ? 0 : shippingCharge(shipping, subtotal - discountTotal);
  const codFee = paymentMethod === 'cod' ? config.payments.cod.fee : 0;

  const lineRates = priced.map((l) => l.rateBps);
  const chargeTax = (amount: number) =>
    calculateChargeTax({ amount, lineRates, placeOfSupply, config });
  const shippingTax = chargeTax(shippingTotal);
  const codFeeTax = chargeTax(codFee);
  const taxed: TaxAmounts[] = [...priced, shippingTax, codFeeTax];

  return {
    lines: priced,
    mrpTotal: sum(lines, (l) => Math.max(l.mrp, l.unitPrice) * l.quantity),
    subtotal,
    discountTotal,
    shippingTotal,
    codFee,
    taxTotal: sum(taxed, (t) => t.taxAmount),
    cgstTotal: sum(taxed, (t) => t.cgst),
    sgstTotal: sum(taxed, (t) => t.sgst),
    igstTotal: sum(taxed, (t) => t.igst),
    total: sum(taxed, (t) => t.lineTotal),
    shippingTax,
    codFeeTax,
  };
}
