import { BUYER_EMAIL, PRODUCTS } from './support/data';
import { addToCart, expect, test } from './support/fixtures';

test('guest changes size; the cart follows them after sign-in', async ({ page }) => {
  await addToCart(page, PRODUCTS.tee.slug, 'Navy', 'M');
  await page.getByRole('link', { name: 'View cart' }).click();
  const main = page.getByRole('main');
  const size = main.getByRole('combobox', { name: 'Size' });
  await size.selectOption({ label: 'L' });
  await expect(size.locator('option:checked')).toHaveText('L');

  await page.goto('/sign-in?next=/cart');
  await page.getByLabel('Email').fill(BUYER_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(process.env.E2E_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();

  await expect(page).toHaveURL(/\/cart$/);
  await expect(main.getByRole('link', { name: PRODUCTS.tee.name })).toBeVisible();
  await expect(size.locator('option:checked')).toHaveText('L');
});
