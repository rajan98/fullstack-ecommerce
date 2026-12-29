import siteConfig from '../../site.config';
import { GUEST_EMAIL, PRODUCTS } from './support/data';
import { addToCart, expect, fillCheckout, test } from './support/fixtures';

test.skip(
  !siteConfig.payments.razorpay.enabled || !process.env.RAZORPAY_KEY_ID?.startsWith('rzp_test_'),
  'Needs Razorpay enabled with test keys',
);

test('opens the Razorpay test checkout', async ({ page }) => {
  await addToCart(page, PRODUCTS.tee.slug, 'Black', 'M');
  await fillCheckout(page, GUEST_EMAIL, 'Karnataka', '560001');
  await page.getByRole('radio', { name: siteConfig.payments.razorpay.label }).check();
  await page.getByRole('button', { name: /^Continue to payment/ }).click();
  await expect(page.getByRole('heading', { name: 'Complete your payment' })).toBeVisible();
  await expect(page.locator('iframe.razorpay-checkout-frame')).toBeVisible({ timeout: 30_000 });
});
