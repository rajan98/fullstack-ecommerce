import siteConfig from '../../site.config';
import { GUEST_EMAIL, PHONE, PRODUCTS } from './support/data';
import { addToCart, expect, fillCheckout, placeCodOrder, test } from './support/fixtures';

test('guest COD order: invoice, shipping, tracking and exchange', async ({ page, adminPage }) => {
  test.setTimeout(180_000);
  await addToCart(page, PRODUCTS.polo.slug, 'Olive', 'M');
  await fillCheckout(page, GUEST_EMAIL, 'Karnataka', '560001');
  const orderNumber = await placeCodOrder(page);
  await expect(page.getByText(/Invoice \S+/).first()).toBeVisible();

  await adminPage.goto(`/admin/orders?q=${orderNumber}`);
  await adminPage.getByRole('link', { name: orderNumber }).click();
  await adminPage.getByRole('button', { name: 'Start processing' }).click();
  await expect(adminPage.getByText('Marked as processing')).toBeVisible();

  await adminPage.getByRole('button', { name: 'Add tracking' }).click();
  const dialog = adminPage.getByRole('dialog');
  await dialog.getByLabel('Courier').fill('Delhivery');
  await dialog.getByLabel('Tracking number (AWB)').fill('E2E123456');
  await dialog.getByRole('button', { name: 'Mark shipped' }).click();
  await expect(dialog).toBeHidden();
  await adminPage.getByRole('button', { name: 'Mark delivered' }).click();
  await expect(adminPage.getByText('Marked as delivered')).toBeVisible();

  // Drop the checkout cookie so lookup has to grant access on its own.
  await page.context().clearCookies();
  await page.goto('/orders/lookup');
  await page.getByLabel('Order number').fill(orderNumber);
  await page.getByLabel('Email or mobile number').fill(PHONE);
  await page.getByRole('button', { name: 'Find order' }).click();
  await expect(page).toHaveURL(new RegExp(`/orders/${orderNumber}$`));
  await expect(page.getByText('E2E123456', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Invoice' })).toBeVisible();

  if (!siteConfig.features.returns) return;
  await page
    .getByRole('main')
    .getByRole('link', { name: /Return/ })
    .click();
  await page.getByRole('combobox', { name: 'Quantity' }).selectOption('1');
  if (siteConfig.featureOptions.returns.allowExchange) {
    await page.getByRole('combobox', { name: 'Replace with' }).selectOption({ index: 1 });
  }
  await page.getByRole('combobox', { name: 'Reason' }).selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Send request' }).click();
  await expect(page).toHaveURL(new RegExp(`/orders/${orderNumber}$`));
  await expect(page.getByRole('heading', { name: 'Returns and refunds' })).toBeVisible();
});
