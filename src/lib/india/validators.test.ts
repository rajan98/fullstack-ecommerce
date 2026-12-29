import { describe, expect, it } from 'vitest';
import { gstinSchema, indianMobileSchema, pincodeSchema } from './validators';

describe('India validators', () => {
  it('validates PIN codes', () => {
    expect(pincodeSchema.parse(' 560001 ')).toBe('560001');
    expect(pincodeSchema.safeParse('060001').success).toBe(false);
    expect(pincodeSchema.safeParse('56001').success).toBe(false);
  });

  it.each(['98765 43210', '+91 98765-43210', '919876543210', '09876543210'])(
    'normalises mobile %s',
    (input) => {
      expect(indianMobileSchema.parse(input)).toBe('+919876543210');
    },
  );

  it.each(['12345 67890', '98765', '+1 9876543210'])('rejects mobile %s', (input) => {
    expect(indianMobileSchema.safeParse(input).success).toBe(false);
  });

  it('keeps a mobile that itself starts with 91', () => {
    expect(indianMobileSchema.parse('9123456789')).toBe('+919123456789');
  });

  it('verifies GSTIN format, state code and checksum', () => {
    const error = (v: string) => gstinSchema.safeParse(v).error?.issues[0]?.message;
    expect(gstinSchema.parse('27aapfu0939f1zv')).toBe('27AAPFU0939F1ZV');
    expect(error('27AAPFU0939F1ZW')).toBe('GSTIN checksum is invalid');
    expect(error('99AAPFU0939F1ZV')).toBe('GSTIN has an unknown state code');
    expect(error('27AAPFU0939F1AV')).toBe('Enter a valid 15-character GSTIN');
  });
});
