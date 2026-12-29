import { describe, expect, it } from 'vitest';
import {
  availableSizesForColor,
  generateVariants,
  resolveVariant,
  variantTitle,
  type VariantDraft,
} from './variants';

const options = (colors: string[], sizes: string[]) => [
  { name: 'Color', values: colors.map((value) => ({ value })) },
  { name: 'Size', values: sizes.map((value) => ({ value })) },
];

describe('generateVariants', () => {
  const first = generateVariants(options(['Navy', 'Black'], ['S', 'M', 'L']), [], 'polo');

  it('creates one variant per color and size with readable SKUs', () => {
    expect(first).toHaveLength(6);
    expect(first[0]!.sku).toBe('POLO-NAVY-S');
    expect(variantTitle(first[0]!.optionValues, options(['Navy'], ['S']))).toBe('Navy / S');
  });

  it('keeps entered data and copies the latest price of the same color to new sizes', () => {
    const saved: VariantDraft = { ...first[0]!, id: 'saved', price: 100, stock: 4 };
    const edited = { ...saved, price: 59900, sku: 'CUSTOM' };
    const next = generateVariants(
      options(['Navy', 'Black'], ['S', 'M', 'L', 'XL']),
      [saved, edited, ...first.slice(1)],
      'polo',
    );

    expect(next).toHaveLength(8);
    expect(next[0]).toEqual(edited);
    const navyXl = resolveVariant(next, { Size: 'XL', Color: 'Navy' })!;
    expect(navyXl).toMatchObject({ sku: 'POLO-NAVY-XL', stock: 0, price: null });
    expect(navyXl.id).toBeUndefined();
  });

  it('brings back a removed combination with its original id', () => {
    const saved = first.map((v, i) => ({ ...v, id: `id-${i}` }));
    const removed = generateVariants(options(['Navy'], ['S', 'M', 'L']), saved, 'polo');
    const restored = generateVariants(
      options(['Navy', 'Black'], ['S', 'M', 'L']),
      [...saved, ...removed],
      'polo',
    );
    expect(restored.map((v) => v.id)).toEqual(saved.map((v) => v.id));
  });

  it('gives a product without options a single default variant', () => {
    const [only, ...rest] = generateVariants(options([], []), [], 'belt');
    expect(rest).toHaveLength(0);
    expect(only).toMatchObject({ sku: 'BELT', optionValues: {} });
    expect(variantTitle({}, [])).toBe('Default');
  });
});

describe('availableSizesForColor', () => {
  it('lists the sizes of one color with stock', () => {
    const variants = [
      { optionValues: { Color: 'Navy', Size: 'S' }, stock: 0 },
      { optionValues: { Color: 'Navy', Size: 'M' }, stock: 3 },
      { optionValues: { Color: 'Red', Size: 'S' }, stock: 9 },
    ];
    expect(availableSizesForColor(variants, 'Navy').map((s) => [s.size, s.stock])).toEqual([
      ['S', 0],
      ['M', 3],
    ]);
  });
});
