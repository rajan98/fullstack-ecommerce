import { describe, expect, it } from 'vitest';
import { absoluteUrl, slugify } from './utils';

describe('utils', () => {
  it('makes URL-safe slugs', () => {
    expect(slugify('Men’s T-Shirts & Polos')).toBe('mens-t-shirts-and-polos');
    expect(slugify('  Café — Crème!  ')).toBe('cafe-creme');
  });

  it('builds absolute URLs from the site URL', () => {
    expect(absoluteUrl('/products?sort=newest')).toBe('http://localhost:3000/products?sort=newest');
  });
});
