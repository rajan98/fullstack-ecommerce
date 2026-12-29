import { describe, expect, it } from 'vitest';
import { allocate, formatMoney, fromMinor, percentOff, toMinor } from './money';

describe('allocate', () => {
  it('shares exactly using the largest remainders', () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(1000, [99900, 349900, 99900])).toEqual([182, 636, 182]);
    expect(allocate(50, [0, 10, 0])).toEqual([0, 50, 0]);
    expect(allocate(0, [10])).toEqual([0]);
  });
});

describe('money', () => {
  it('formats paise with Indian digit grouping', () => {
    expect(formatMoney(12345600)).toBe('₹1,23,456.00');
    expect(formatMoney(99900, { hideZeroDecimals: true })).toBe('₹999');
    expect(formatMoney(99950, { hideZeroDecimals: true })).toBe('₹999.50');
  });

  it('respects currencies without minor units', () => {
    expect(formatMoney(1235, { currency: 'JPY', locale: 'en-US' })).toBe('¥1,235');
    expect(toMinor(1235, 'JPY')).toBe(1235);
  });

  it('converts without floating point drift', () => {
    expect(toMinor(1.005)).toBe(101);
    expect(toMinor(1299.5)).toBe(129950);
    expect(fromMinor(129950)).toBe(1299.5);
  });

  it('never overstates the discount', () => {
    expect(percentOff(89900, 149900)).toBe(40);
    expect(percentOff(1, 1000)).toBe(99);
    expect(percentOff(1000, 900)).toBe(0);
    expect(percentOff(0, 0)).toBe(0);
  });
});
