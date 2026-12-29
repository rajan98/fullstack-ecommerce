import sharp from 'sharp';
import { E2E_SLUG_PREFIX } from './support/data';
import { expect, test } from './support/fixtures';

test('admin creates a product that shoppers can buy, then archives it', async ({
  page,
  adminPage,
}) => {
  const id = Date.now();
  const slug = `${E2E_SLUG_PREFIX}belt-${id}`;
  const name = `E2E Belt ${id}`;
  const photo = await sharp({
    create: { width: 40, height: 50, channels: 3, background: '#77bb44' },
  })
    .png()
    .toBuffer();

  await adminPage.goto('/admin/products/new');
  await adminPage.getByLabel('Name', { exact: true }).fill(name);
  await adminPage.getByLabel('Slug (URL)').fill(slug);
  await adminPage.getByRole('combobox', { name: 'Category' }).click();
  await adminPage.getByRole('option', { name: /Belts/ }).click();
  await adminPage.getByRole('combobox', { name: 'Product type' }).click();
  await adminPage.getByRole('option', { name: 'Accessories' }).click();
  await adminPage
    .getByLabel('Choose images')
    .setInputFiles({ name: 'belt.png', mimeType: 'image/png', buffer: photo });
  await adminPage.getByLabel('Alt text for image 1').fill('A green belt');
  // Accessories come in one size, so a color is the only option.
  await adminPage.getByRole('textbox', { name: 'Custom colors' }).fill('Green');
  await adminPage
    .getByRole('group', { name: 'Colors' })
    .getByRole('button', { name: 'Add', exact: true })
    .click();
  await adminPage.getByLabel('Price for Green', { exact: true }).fill('499');
  await adminPage.getByLabel('Stock for Green').fill('5');
  await adminPage.getByRole('combobox', { name: 'Status' }).click();
  await adminPage.getByRole('option', { name: 'Active' }).click();
  await adminPage.getByRole('button', { name: 'Create product' }).click();
  await expect(adminPage).toHaveURL(/\/admin\/products\/[0-9a-f-]{36}$/);

  await page.goto(`/products/${slug}`);
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add to cart' })).toBeEnabled();

  await adminPage.getByRole('combobox', { name: 'Status' }).click();
  await adminPage.getByRole('option', { name: 'Archived' }).click();
  await adminPage.getByRole('button', { name: 'Save product' }).click();
  await expect(adminPage.getByText('Product saved')).toBeVisible();

  await page.goto(`/products/${slug}`);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});
