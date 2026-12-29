import { PRODUCTS } from './support/data';
import { expect, test } from './support/fixtures';

test('color, size, size guide and PIN check', async ({ page }) => {
  await page.goto(`/products/${PRODUCTS.tee.slug}`);
  const color = page.getByRole('group', { name: 'Color' }).getByRole('button', { name: 'White' });
  await color.click();
  await expect(color).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/color=White/);

  const size = page
    .getByRole('group', { name: 'Size' })
    .getByRole('button', { name: 'M', exact: true });
  await size.click();
  await expect(size).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Size guide' }).click();
  await expect(
    page.getByRole('dialog').getByRole('cell', { name: 'M', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByRole('textbox', { name: 'Delivery PIN code' }).fill('560001');
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByRole('status').filter({ hasText: /deliver|arrives/i })).toBeVisible();
});
