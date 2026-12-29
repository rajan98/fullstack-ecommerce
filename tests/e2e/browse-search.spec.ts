import { PRODUCTS } from './support/data';
import { expect, test } from './support/fixtures';

test('filters by size and color', async ({ page }) => {
  await page.goto('/products');
  const filters = page.getByRole('complementary', { name: 'Filters' });
  await filters.getByRole('button', { name: 'M', exact: true }).click();
  await expect(page).toHaveURL(/size=M/);
  await filters.getByRole('button', { name: 'Navy' }).click();
  await expect(page).toHaveURL(/color=Navy/);

  await expect(page.getByRole('link', { name: PRODUCTS.tee.name }).first()).toBeVisible();
  // Sneakers come in UK sizes only, so size M excludes them.
  await expect(page.getByRole('link', { name: /Court Sneakers/ })).toHaveCount(0);
});

test('searches from the header', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Search' }).click();
  const box = page.getByRole('searchbox', { name: 'Search products' });
  await box.fill('polo');
  await box.press('Enter');
  await expect(page).toHaveURL(/\/search\?q=polo/);
  await expect(page.getByRole('link', { name: PRODUCTS.polo.name }).first()).toBeVisible();
});
