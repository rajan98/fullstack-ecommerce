import { describe, expect, it } from 'vitest';
import { makeConfig } from '../../tests/helpers/config';

describe('site config', () => {
  it('accepts the project config and derives name-based defaults', () => {
    const config = makeConfig({ site: { name: 'Acme' } });
    expect(config.seo.titleTemplate).toBe('%s | Acme');
    expect(config.seo.defaultTitle).toBe('Acme');
    expect(config.site.logo.alt).toBe('Acme');
  });

  it.each([
    [{ theme: { colors: { primary: 'red' } } }, 'theme.colors.primary: must be a hex color'],
    [{ localization: { currency: 'XXZ' } }, 'localization.currency: is not a valid ISO 4217 code'],
    [{ site: { name: '' } }, 'site.name: is required'],
    [
      { catalog: { productTypes: { apparel: { taxClass: 'luxury' } } } },
      'catalog.productTypes.apparel.taxClass: "luxury" is not defined',
    ],
    [{ tax: { gst: { stateCode: '99' } } }, 'tax.gst.stateCode: "99" is not an Indian GST state'],
    [{ tax: { gst: { gstin: '27AAPFU0939F1ZV' } } }, 'tax.gst.gstin: must start with'],
    [{ commerce: { invoicePrefix: 'SHOP' } }, 'commerce.invoicePrefix'],
    [{ shipping: { rates: 'provider' as const } }, 'shipping.rates'],
    [
      { payments: { razorpay: { enabled: false }, cod: { enabled: false } } },
      'payments: enable at least one payment method',
    ],
  ])('rejects %j', (override, message) => {
    expect(() => makeConfig(override)).toThrow(message);
  });

  it('requires ascending tax slabs with only the last one unbounded', () => {
    const slabs = [{ upToUnitValue: 500, rate: 5 }, { upToUnitValue: 100, rate: 12 }, { rate: 18 }];
    expect(() => makeConfig({ tax: { gst: { classes: { apparel: { slabs } } } } })).toThrow(
      'slabs.1.upToUnitValue: slabs must be in ascending order',
    );
  });

  it('keeps payment methods in the order written in site.config.ts', () => {
    const config = makeConfig();
    const reordered = makeConfig({ payments: {} });
    expect(Object.keys(config.payments)).toEqual(['razorpay', 'cod', 'stripe']);
    expect(Object.keys(reordered.payments)).toEqual(Object.keys(config.payments));
  });
});
