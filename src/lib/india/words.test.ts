import { describe, expect, it } from 'vitest';
import { amountInWordsINR } from './words';

describe('amountInWordsINR', () => {
  it.each([
    [0, 'Rupees Zero Only'],
    [50, 'Rupees Zero and Fifty Paise Only'],
    [12345650, 'Rupees One Lakh Twenty-Three Thousand Four Hundred Fifty-Six and Fifty Paise Only'],
    [1_00_00_000 * 100, 'Rupees One Crore Only'],
    [123_00_00_000 * 100, 'Rupees One Hundred Twenty-Three Crore Only'],
  ])('%i paise', (paise, words) => {
    expect(amountInWordsINR(paise)).toBe(words);
  });

  it('rejects negative or fractional paise', () => {
    expect(() => amountInWordsINR(-1)).toThrow(RangeError);
    expect(() => amountInWordsINR(1.5)).toThrow(RangeError);
  });
});
