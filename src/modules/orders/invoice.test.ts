/** Verifies what can still be credited after earlier refunds. */
import { describe, expect, it } from 'vitest';
import { reverseTax } from '@/modules/tax/engine';
import { itemComponents, remainingLines } from './invoice';
import type { OrderWithItems } from './service';

const empty = {
  taxableValue: 0,
  rateBps: 0,
  taxAmount: 0,
  cgst: 0,
  sgst: 0,
  igst: 0,
  lineTotal: 0,
};
const item = (id: string, quantity: number, lineTotal: number, rate: number, tax: number) => ({
  id,
  productName: id,
  color: null,
  size: null,
  sku: id,
  hsnCode: '6109',
  quantity,
  unitPrice: Math.round(lineTotal / quantity),
  discountAmount: 0,
  taxableValue: lineTotal - tax,
  taxRateBps: rate,
  taxAmount: tax,
  cgst: Math.floor(tax / 2),
  sgst: tax - Math.floor(tax / 2),
  igst: 0,
  lineTotal,
});
const order = (...items: ReturnType<typeof item>[]) =>
  ({ items, chargeTaxes: { shipping: empty, codFee: empty } }) as unknown as OrderWithItems;

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe('refunds after earlier credit notes', () => {
  it('never credits a line twice, so tax reverses exactly', () => {
    const bought = order(item('a', 1, 105000, 500, 5000), item('b', 1, 354000, 1800, 54000));
    const first = reverseTax(
      itemComponents(bought, [], [{ orderItemId: 'a', quantity: 1 }]),
      105000,
    );
    const rest = reverseTax(
      remainingLines(bought, first.lines).filter((l) => l.lineTotal > 0),
      354000,
    );

    expect(rest.lines.map((l) => l.key)).toEqual(['b']);
    expect(first.taxAmount + rest.taxAmount).toBe(59000);
  });

  it('gives the last unit the rounding remainder', () => {
    const bought = order(item('a', 2, 199801, 500, 9515));
    const one = [{ orderItemId: 'a', quantity: 1 }];
    const first = reverseTax(itemComponents(bought, [], one), 99901);
    const second = itemComponents(bought, first.lines, one);

    expect(second.map((l) => l.lineTotal)).toEqual([99900]);
    expect(first.taxAmount + sum(second.map((l) => l.taxAmount))).toBe(9515);
    expect(() => itemComponents(bought, [...first.lines, ...second], one)).toThrow('already');
  });

  it('leaves units returnable after an amount-only refund, at the lower value', () => {
    const bought = order(item('a', 1, 100000, 500, 4762));
    const goodwill = reverseTax(remainingLines(bought, []), 10000);
    const back = itemComponents(bought, goodwill.lines, [{ orderItemId: 'a', quantity: 1 }]);
    expect(back[0]!.lineTotal).toBe(90000);
  });
});
