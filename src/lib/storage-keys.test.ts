import { describe, expect, it } from 'vitest';
import { productImageKey, returnImageKey } from './storage-keys';

describe('storage keys', () => {
  it('groups files by record with a unique name', () => {
    expect(productImageKey('p1')).toMatch(/^products\/p1\/[0-9a-f-]{36}\.webp$/);
    expect(returnImageKey('r1', 'jpg')).toMatch(/^returns\/r1\/.+\.jpg$/);
    expect(productImageKey('p1')).not.toBe(productImageKey('p1'));
  });
});
