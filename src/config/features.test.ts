import { describe, expect, it } from 'vitest';
import { withConfig } from '../../tests/helpers/config';

const load = () => import('./features');

describe('feature flags', () => {
  it('follows config.features', async () => {
    const { isEnabled, requireFeature, FeatureGate } = await withConfig(
      { features: { wishlist: false, reviews: true } },
      load,
    );
    expect(isEnabled('wishlist')).toBe(false);
    expect(isEnabled('reviews')).toBe(true);
    expect(() => requireFeature('wishlist')).toThrow();
    expect(() => requireFeature('reviews')).not.toThrow();
    expect(FeatureGate({ flag: 'wishlist', children: 'x' })).toBeNull();
    expect(FeatureGate({ flag: 'reviews', children: 'x' })).toBe('x');
  });
});
