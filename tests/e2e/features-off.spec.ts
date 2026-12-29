/**
 * Pages of features switched off in site.config.ts must 404. CI also runs this file against a build
 * with every optional feature off; unit coverage is in tests/features-off.test.ts.
 */
import siteConfig from '../../site.config';
import { expect, test } from './support/fixtures';

type Flag = keyof typeof siteConfig.features;

const ROUTES: Partial<Record<Flag, { shop: string[]; admin: string[] }>> = {
  wishlist: { shop: ['/wishlist'], admin: [] },
  reviews: { shop: [], admin: ['/admin/reviews'] },
  coupons: { shop: [], admin: ['/admin/coupons'] },
  newsletter: { shop: ['/newsletter/unsubscribe?token=x'], admin: ['/admin/newsletter'] },
  banners: { shop: [], admin: ['/admin/banners'] },
  cmsPages: { shop: ['/contact', '/pages/about'], admin: ['/admin/pages'] },
  returns: { shop: [], admin: ['/admin/returns'] },
};

const off = (Object.keys(ROUTES) as Flag[]).filter((flag) => !siteConfig.features[flag]);

test.skip(off.length === 0, 'Every feature with its own pages is on');

test('disabled features have no pages or links', async ({ page, adminPage }) => {
  test.setTimeout(180_000);
  for (const flag of off) {
    for (const [target, paths] of [
      [page, ROUTES[flag]!.shop],
      [adminPage, ROUTES[flag]!.admin],
    ] as const) {
      for (const path of paths) {
        await target.goto(path);
        await expect(
          target.getByRole('heading', { name: 'Page not found' }),
          `${flag}: ${path}`,
        ).toBeVisible();
      }
    }
  }
  await page.goto('/');
  if (!siteConfig.features.wishlist) {
    await expect(page.getByRole('link', { name: /wishlist/i })).toHaveCount(0);
  }
  await adminPage.goto('/admin');
  if (!siteConfig.features.coupons) {
    await expect(adminPage.getByRole('link', { name: 'Coupons' })).toHaveCount(0);
  }
});
