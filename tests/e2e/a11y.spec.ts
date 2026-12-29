/** Axe checks on key pages plus a keyboard-only walkthrough of the main controls. */
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { PRODUCTS } from './support/data';
import { addToCart, expect, test } from './support/fixtures';

async function expectAccessible(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious = violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect.soft(serious, path).toEqual([]);
}

test('shop pages have no serious axe violations', async ({ page }) => {
  test.setTimeout(180_000);
  await addToCart(page, PRODUCTS.tee.slug, 'Navy', 'M');
  for (const path of [
    '/',
    '/products',
    `/products/${PRODUCTS.tee.slug}`,
    '/cart',
    '/checkout',
    '/sign-in',
    '/sign-up',
    '/orders/lookup',
  ]) {
    await expectAccessible(page, path);
  }
});

test('admin pages have no serious axe violations', async ({ adminPage }) => {
  test.setTimeout(180_000);
  for (const path of ['/admin', '/admin/products', '/admin/products/new', '/admin/orders']) {
    await expectAccessible(adminPage, path);
  }
});

/** Focus a button and activate it from the keyboard. */
async function press(page: Page, name: string | RegExp, key = 'Enter') {
  const button = page.getByRole('button', { name }).first();
  await button.focus();
  await page.keyboard.press(key);
  return button;
}

test('keyboard: color, size, size guide and cart drawer', async ({ page }) => {
  await page.goto(`/products/${PRODUCTS.tee.slug}`);
  await press(page, 'White', 'Space');
  await expect(page).toHaveURL(/color=White/);
  const size = page
    .getByRole('group', { name: 'Size' })
    .getByRole('button', { name: 'M', exact: true });
  await size.focus();
  await page.keyboard.press('Space');
  await expect(size).toHaveAttribute('aria-pressed', 'true');

  const guide = await press(page, 'Size guide');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(guide).toBeFocused();

  const add = await press(page, 'Add to cart');
  await expect(page.getByRole('dialog', { name: /Your cart/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(add).toBeFocused();
});

test('keyboard: mobile menu and filter sheet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/products');
  for (const name of [/menu/i, 'Filters']) {
    const trigger = await press(page, name);
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(trigger).toBeFocused();
  }
});
