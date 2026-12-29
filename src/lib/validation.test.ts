import { describe, expect, it } from 'vitest';
import { emailSchema, moneyInputSchema, paginationSchema } from './validation';

describe('shared schemas', () => {
  it('normalises email addresses', () => {
    expect(emailSchema.parse('  Buyer@Example.COM ')).toBe('buyer@example.com');
    expect(emailSchema.safeParse('buyer@').success).toBe(false);
  });

  it('turns typed amounts into paise', () => {
    expect(moneyInputSchema.parse('1,299.50')).toBe(129950);
    expect(moneyInputSchema.parse('₹ 1,23,456')).toBe(12345600);
  });

  it.each(['', '-5', '1.999', '12a', '1.2.3'])('rejects amount "%s"', (value) => {
    expect(moneyInputSchema.safeParse(value).success).toBe(false);
  });

  it('parses URL paging params with limits', () => {
    expect(paginationSchema.parse({})).toEqual({ page: 1, pageSize: 20 });
    expect(paginationSchema.parse({ page: '3' }).page).toBe(3);
    expect(paginationSchema.safeParse({ pageSize: '1000' }).success).toBe(false);
  });
});
