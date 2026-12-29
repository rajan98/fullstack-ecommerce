import { describe, expect, it } from 'vitest';
import { makeConfig, type ConfigOverrides } from '../../../tests/helpers/config';
import {
  calculateChargeTax,
  calculateLineTax,
  resolveTaxClass,
  reverseTax,
  splitGst,
} from './engine';

const GSTIN = '29AAPFU0939F1ZR'; // Karnataka seller
/** A GST-registered store with optional overrides. */
const config = ({ tax, ...rest }: ConfigOverrides = {}) =>
  makeConfig({ ...rest, tax: { ...tax, gst: { gstin: GSTIN, ...tax?.gst } } });

const registered = config();
const exclusive = config({ tax: { pricesIncludeTax: false } });

describe('calculateLineTax', () => {
  it.each([
    // [name, unitPrice, qty, discount, class, state, rate, taxable, cgst, sgst, igst]
    ['₹999 apparel intra-state', 99900, 1, 0, 'apparel', '29', 500, 95143, 2378, 2379, 0],
    ['₹2,625 stays in the 5% slab', 262500, 1, 0, 'apparel', '29', 500, 250000, 6250, 6250, 0],
    ['₹2,626 moves to 18%', 262600, 1, 0, 'apparel', '29', 1800, 222542, 20029, 20029, 0],
    ['₹3,499 footwear inter-state', 349900, 1, 0, 'footwear', '27', 1800, 296525, 0, 0, 53375],
    ['slab is per unit, not per line', 200000, 3, 0, 'apparel', '29', 500, 571429, 14285, 14286, 0],
    ['discount drops a unit a slab', 300000, 1, 40000, 'apparel', '29', 500, 247619, 6190, 6191, 0],
    ['no address yet assumes intra-state', 10500, 1, 0, 'apparel', null, 500, 10000, 250, 250, 0],
  ] as const)(
    '%s',
    (_, unitPrice, quantity, discountAmount, taxClass, state, rate, taxable, cgst, sgst, igst) => {
      const result = calculateLineTax({
        unitPrice,
        quantity,
        discountAmount,
        taxClass,
        placeOfSupply: state,
        config: registered,
      });
      expect(result).toEqual({
        rateBps: rate,
        taxableValue: taxable,
        taxAmount: cgst + sgst + igst,
        cgst,
        sgst,
        igst,
        lineTotal: unitPrice * quantity - discountAmount,
      });
    },
  );

  it('adds tax on top of exclusive prices', () => {
    const result = calculateLineTax({
      unitPrice: 250000,
      quantity: 1,
      taxClass: 'apparel',
      placeOfSupply: '29',
      config: exclusive,
    });
    expect(result).toMatchObject({ taxableValue: 250000, taxAmount: 12500, lineTotal: 262500 });
  });

  it.each([
    ['mode none', makeConfig({ tax: { mode: 'none' } })],
    ['unregistered seller', makeConfig({ tax: { gst: { gstin: '' } } })],
  ])('charges nothing for %s', (_, cfg) => {
    const result = calculateLineTax({
      unitPrice: 99900,
      quantity: 2,
      taxClass: 'apparel',
      config: cfg,
    });
    expect(result).toMatchObject({ rateBps: 0, taxAmount: 0, lineTotal: 199800 });
  });

  it('uses one rate without a CGST/SGST split in simple mode', () => {
    const cfg = makeConfig({ tax: { mode: 'simple', simple: { rate: 10 } } });
    const result = calculateLineTax({
      unitPrice: 11000,
      quantity: 1,
      taxClass: 'apparel',
      config: cfg,
    });
    expect(result).toMatchObject({ taxAmount: 1000, cgst: 0, sgst: 0, igst: 0 });
  });
});

describe('splitGst', () => {
  it('puts the odd paisa on SGST', () => {
    expect(splitGst(5, true)).toEqual({ cgst: 2, sgst: 3, igst: 0 });
    expect(splitGst(5, false)).toEqual({ cgst: 0, sgst: 0, igst: 5 });
  });
});

describe('calculateChargeTax', () => {
  it('uses the highest item rate', () => {
    const result = calculateChargeTax({
      amount: 4900,
      lineRates: [500, 1800],
      placeOfSupply: '29',
      config: registered,
    });
    expect(result).toMatchObject({ rateBps: 1800, taxableValue: 4153, taxAmount: 747 });
  });

  it('uses the fixed rate when configured', () => {
    const cfg = config({ tax: { gst: { shippingTax: { mode: 'fixed', rate: 18 } } } });
    const result = calculateChargeTax({
      amount: 5000,
      lineRates: [500],
      placeOfSupply: '07',
      config: cfg,
    });
    expect(result).toMatchObject({ rateBps: 1800, igst: 763, lineTotal: 5000 });
  });

  it('adds COD fee tax on top in exclusive mode', () => {
    const result = calculateChargeTax({
      amount: 4000,
      lineRates: [500],
      placeOfSupply: '29',
      config: exclusive,
    });
    expect(result).toMatchObject({ taxAmount: 200, lineTotal: 4200 });
  });

  it('is empty when there is no charge', () => {
    const result = calculateChargeTax({ amount: 0, lineRates: [1800], config: registered });
    expect(result).toMatchObject({ rateBps: 0, lineTotal: 0 });
  });
});

describe('reverseTax', () => {
  const item = {
    description: 'Tee',
    hsnCode: '6109',
    quantity: 2,
    rateBps: 500,
    lineTotal: 199800,
    taxAmount: 9514,
    cgst: 4757,
    sgst: 4757,
    igst: 0,
  };
  const shipping = { ...item, description: 'Shipping', lineTotal: 4900, taxAmount: 233 };
  const charge = { ...shipping, cgst: 116, sgst: 117 };

  it('reverses every line exactly for a full refund', () => {
    const result = reverseTax([item, charge], 204700);
    expect(result).toMatchObject({ taxAmount: 9747, cgst: 4873, sgst: 4874, igst: 0 });
    expect(result.taxableValue + result.taxAmount).toBe(204700);
  });

  it('shares a partial refund pro-rata, keeping the tax split', () => {
    const result = reverseTax([item, charge], 99900);
    expect(result.lines.map((l) => l.lineTotal)).toEqual([97509, 2391]);
    expect(result.cgst + result.sgst).toBe(result.taxAmount);
    expect(result.taxableValue + result.taxAmount).toBe(99900);
  });

  it('reverses IGST as IGST and rejects amounts above what was paid', () => {
    const inter = { ...item, cgst: 0, sgst: 0, igst: 9514 };
    expect(reverseTax([inter], 99900)).toMatchObject({ igst: 4757, cgst: 0 });
    expect(() => reverseTax([inter], 199801)).toThrow(RangeError);
  });
});

describe('resolveTaxClass', () => {
  const product = { taxClass: null, productType: 'footwear', hsnCode: null };

  it('falls back from product to product type to default', () => {
    expect(resolveTaxClass(product, registered)).toEqual({
      taxClass: 'footwear',
      hsnCode: '6403',
    });
    expect(resolveTaxClass({ ...product, taxClass: 'accessories' }, registered).taxClass).toBe(
      'accessories',
    );
    expect(resolveTaxClass({ ...product, productType: 'unknown' }, registered).taxClass).toBe(
      'apparel',
    );
  });

  it('prefers the product HSN code', () => {
    expect(resolveTaxClass({ ...product, hsnCode: '640299' }, registered).hsnCode).toBe('640299');
  });
});
