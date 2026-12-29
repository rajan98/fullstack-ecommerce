import { describe, expect, it } from 'vitest';
import { isFiltered, parseProductFilters } from './storefront-filters';
import { toPrefixQuery } from './search';
import { isAvailable } from './variants';

describe('parseProductFilters', () => {
  it('defaults to the newest, unfiltered first page', () => {
    const filters = parseProductFilters({});
    expect(filters).toMatchObject({ q: '', sort: 'newest', page: 1, sizes: [], inStock: false });
    expect(isFiltered(filters)).toBe(false);
  });

  it('reads repeated values, rupees as paise, and relevance for searches', () => {
    const filters = parseProductFilters({
      q: ' navy ',
      size: ['M', 'L', 'M'],
      color: 'Navy',
      min: '499',
      max: '1999.5',
      discount: '30',
      stock: '1',
      page: '3',
    });
    expect(filters).toMatchObject({
      q: 'navy',
      sizes: ['M', 'L'],
      colors: ['Navy'],
      minPrice: 49900,
      maxPrice: 199950,
      minDiscount: 30,
      inStock: true,
      sort: 'relevance',
      page: 3,
    });
    expect(isFiltered(filters)).toBe(true);
  });

  it('ignores values it cannot use', () => {
    const filters = parseProductFilters({
      gender: ['robots', 'men'],
      type: 'cars',
      min: 'abc',
      discount: '500',
      sort: 'hacks',
      page: '-1',
    });
    expect(filters).toMatchObject({
      genders: ['men'],
      productType: undefined,
      minPrice: undefined,
      minDiscount: undefined,
      sort: 'newest',
      page: 1,
    });
  });
});

describe('toPrefixQuery', () => {
  it('builds safe prefix terms that also match singulars', () => {
    expect(toPrefixQuery('Navy shirts')).toBe('navy:* & (shirts:* | shirt:*)');
    expect(toPrefixQuery('dresses')).toBe('(dresses:* | dresse:* | dress:*)');
    expect(toPrefixQuery("men's t-shirt'); drop --")).toBe('men:* & t:* & shirt:* & drop:*');
    expect(toPrefixQuery(' !!! ')).toBeNull();
  });
});

describe('isAvailable', () => {
  const inventory = { trackStock: true, allowBackorder: false, lowStockThreshold: 5 };

  it('follows the stock settings', () => {
    expect(isAvailable(0, inventory)).toBe(false);
    expect(isAvailable(0, { ...inventory, allowBackorder: true })).toBe(true);
    expect(isAvailable(0, { ...inventory, trackStock: false })).toBe(true);
  });
});
