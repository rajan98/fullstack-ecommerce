/**
 * Price breakdown rows shown at checkout, on the order page and in emails.
 * Usage: priceSummary(totals).rows.map((r) => [r.label, formatMoney(r.amount)])
 */
import { config } from '@/config';
import { formatMoney } from './money';

export type PriceSummaryInput = {
  /** Sum of MRPs; omit when unknown (stored orders). */
  mrpTotal?: number;
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  codFee: number;
  taxTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  total: number;
  pricesIncludeTax: boolean;
};

export type PriceRow = { label: string; amount: number };

const taxLabel = () => (config.tax.mode === 'simple' ? config.tax.simple.label : 'GST');

function taxRows(t: PriceSummaryInput): PriceRow[] {
  const split = [
    { label: 'CGST', amount: t.cgstTotal },
    { label: 'SGST', amount: t.sgstTotal },
    { label: 'IGST', amount: t.igstTotal },
  ].filter((row) => row.amount > 0);
  return split.length > 0 ? split : [{ label: taxLabel(), amount: t.taxTotal }];
}

export function priceSummary(t: PriceSummaryInput) {
  const mrpSavings = (t.mrpTotal ?? t.subtotal) - t.subtotal;
  const rows: PriceRow[] = [];
  if (mrpSavings > 0) {
    rows.push({ label: 'Total MRP', amount: t.mrpTotal! });
    rows.push({ label: 'Discount on MRP', amount: -mrpSavings });
  }
  rows.push({ label: 'Subtotal', amount: t.subtotal });
  if (t.discountTotal > 0) rows.push({ label: 'Coupon discount', amount: -t.discountTotal });
  rows.push({ label: 'Shipping', amount: t.shippingTotal });
  if (t.codFee > 0) rows.push({ label: 'Cash on Delivery fee', amount: t.codFee });
  // Inclusive prices already contain the tax, so it is only mentioned.
  const taxes = t.taxTotal > 0 ? taxRows(t) : [];
  if (!t.pricesIncludeTax) rows.push(...taxes);

  return {
    rows,
    total: t.total,
    taxNote:
      t.pricesIncludeTax && taxes.length > 0
        ? `Includes ${formatMoney(t.taxTotal)} ${taxLabel()} (${taxes
            .map((row) => `${row.label} ${formatMoney(row.amount)}`)
            .join(' + ')})`
        : null,
  };
}
