/**
 * GST / simple / no-tax maths in integer paise, pure (specs §18.3).
 * Usage: calculateLineTax({ unitPrice: 99900, quantity: 1, taxClass: 'apparel', placeOfSupply: '29', config })
 */
import type { SiteConfig } from '@/config/schema';
import { allocate } from '@/lib/money';

type TaxConfig = Pick<SiteConfig, 'tax'>;

export type TaxAmounts = {
  taxableValue: number;
  rateBps: number;
  taxAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  /** What the buyer pays for this line (equals the taxable value plus tax). */
  lineTotal: number;
};

/** True when GST is actually collected (GST mode and a registered seller). */
export function isGstCharged(config: TaxConfig): boolean {
  return config.tax.mode === 'gst' && config.tax.gst.gstin !== '';
}

/** Tax class and HSN code: product override → product type default → store default. */
export function resolveTaxClass(
  product: { taxClass: string | null; productType: string; hsnCode: string | null },
  config: Pick<SiteConfig, 'tax' | 'catalog'>,
): { taxClass: string; hsnCode: string | null } {
  const { classes, defaultClass } = config.tax.gst;
  const taxClass =
    [product.taxClass, config.catalog.productTypes[product.productType]?.taxClass].find(
      (key) => key && classes[key],
    ) ?? defaultClass;
  return { taxClass, hsnCode: product.hsnCode ?? classes[taxClass]?.hsn ?? null };
}

/** Split a GST amount into CGST + SGST (same state) or IGST (other state). */
export function splitGst(taxAmount: number, intraState: boolean) {
  if (!intraState) return { cgst: 0, sgst: 0, igst: taxAmount };
  const cgst = Math.floor(taxAmount / 2);
  return { cgst, sgst: taxAmount - cgst, igst: 0 };
}

const toBps = (percent: number) => Math.round(percent * 100);

/** Apply a rate to an amount that includes tax or not, depending on the store setting. */
function applyRate(
  amount: number,
  rateBps: number,
  placeOfSupply: string | null | undefined,
  config: TaxConfig,
): TaxAmounts {
  const inclusive = config.tax.pricesIncludeTax;
  const taxableValue = inclusive ? Math.round((amount * 10000) / (10000 + rateBps)) : amount;
  const taxAmount = inclusive
    ? amount - taxableValue
    : Math.round((taxableValue * rateBps) / 10000);
  // Without an address yet we assume a sale inside the seller's state.
  const intraState = !placeOfSupply || placeOfSupply === config.tax.gst.stateCode;
  const split = isGstCharged(config)
    ? splitGst(taxAmount, intraState)
    : { cgst: 0, sgst: 0, igst: 0 };
  return { taxableValue, rateBps, taxAmount, ...split, lineTotal: taxableValue + taxAmount };
}

/** GST slabs apply to the value of one unit (after discount). */
function slabRateBps(netUnit: number, taxClass: string, config: TaxConfig): number {
  const slabs = config.tax.gst.classes[taxClass]?.slabs ?? [];
  for (const { rate, upToUnitValue } of slabs) {
    const rateBps = toBps(rate);
    const taxable = config.tax.pricesIncludeTax
      ? Math.round((netUnit * 10000) / (10000 + rateBps))
      : netUnit;
    if (upToUnitValue === undefined || taxable <= upToUnitValue) return rateBps;
  }
  return toBps(slabs.at(-1)?.rate ?? 0);
}

/** Tax for one order line; `discountAmount` is the line's share of any discount. */
export function calculateLineTax({
  unitPrice,
  quantity,
  discountAmount = 0,
  taxClass,
  placeOfSupply,
  config,
}: {
  unitPrice: number;
  quantity: number;
  discountAmount?: number;
  taxClass: string;
  placeOfSupply?: string | null;
  config: TaxConfig;
}): TaxAmounts {
  const net = unitPrice * quantity - discountAmount;
  let rateBps = 0;
  if (config.tax.mode === 'simple') rateBps = toBps(config.tax.simple.rate);
  else if (isGstCharged(config))
    rateBps = slabRateBps(Math.round(net / quantity), taxClass, config);
  return applyRate(net, rateBps, placeOfSupply, config);
}

/** Tax on shipping or the COD fee: the highest item rate in the order, or a fixed rate. */ export function calculateChargeTax({
  amount,
  lineRates,
  placeOfSupply,
  config,
}: {
  amount: number;
  /** Rates (bps) of the order's items. */
  lineRates: number[];
  placeOfSupply?: string | null;
  config: TaxConfig;
}): TaxAmounts {
  const { shippingTax } = config.tax.gst;
  let rateBps = 0;
  if (amount > 0 && config.tax.mode === 'simple') rateBps = toBps(config.tax.simple.rate);
  else if (amount > 0 && isGstCharged(config))
    rateBps = shippingTax.mode === 'fixed' ? toBps(shippingTax.rate) : Math.max(0, ...lineRates);
  return applyRate(amount, rateBps, placeOfSupply, config);
}

/** One invoiced line (item, shipping or COD fee) with its stored tax. */
export type TaxedComponent = {
  description: string;
  hsnCode: string | null;
  quantity: number;
  rateBps: number;
  /** Paid for this line, including tax. */
  lineTotal: number;
  taxAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
};

/**
 * Reverse a refunded amount from invoiced lines, pro-rata, for a credit note. Uses the stored
 * tax, never today's rates. A full refund reverses every line exactly.
 */
export function reverseTax<C extends TaxedComponent>(components: C[], amount: number) {
  const total = components.reduce((sum, c) => sum + c.lineTotal, 0);
  if (!Number.isInteger(amount) || amount <= 0 || amount > total) {
    throw new RangeError(`Refund must be between 1 and ${total} paise`);
  }
  const shares = allocate(
    amount,
    components.map((c) => c.lineTotal),
  );
  const lines = components.flatMap((component, i) => {
    const share = shares[i]!;
    if (share <= 0) return [];
    const taxAmount =
      share === component.lineTotal
        ? component.taxAmount
        : Math.round((component.taxAmount * share) / component.lineTotal);
    // A line credited in full keeps its own split, so earlier rounding is carried exactly.
    const split =
      share === component.lineTotal
        ? { cgst: component.cgst, sgst: component.sgst, igst: component.igst }
        : component.igst > 0
          ? splitGst(taxAmount, false)
          : component.cgst + component.sgst > 0
            ? splitGst(taxAmount, true)
            : { cgst: 0, sgst: 0, igst: 0 };
    return [
      { ...component, ...split, lineTotal: share, taxAmount, taxableValue: share - taxAmount },
    ];
  });
  const sum = (key: 'taxableValue' | 'taxAmount' | 'cgst' | 'sgst' | 'igst') =>
    lines.reduce((s, line) => s + line[key], 0);
  return {
    lines,
    amount,
    taxableValue: sum('taxableValue'),
    taxAmount: sum('taxAmount'),
    cgst: sum('cgst'),
    sgst: sum('sgst'),
    igst: sum('igst'),
  };
}
