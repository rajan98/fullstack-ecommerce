/**
 * Shared test setup and page helpers. Every test fails on a CSP violation or an uncaught page
 * error. Usage: import { expect, test } from './support/fixtures'
 */
import { expect, test as base, type BrowserContext, type Page } from '@playwright/test';
import { ADMIN_STATE, PHONE } from './data';

function watch(context: BrowserContext, problems: string[]) {
  context.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) problems.push(message.text());
  });
  context.on('weberror', (error) => problems.push(error.error().message));
}

type Fixtures = { problems: string[]; adminPage: Page };

export const test = base.extend<Fixtures>({
  problems: [
    async ({ context }, use) => {
      const problems: string[] = [];
      watch(context, problems);
      await use(problems);
      expect(problems, 'CSP violations and page errors').toEqual([]);
    },
    { auto: true },
  ],
  /** A second browser signed in as the test admin. */
  adminPage: async ({ browser, problems }, use) => {
    const context = await browser.newContext({ storageState: ADMIN_STATE });
    watch(context, problems);
    await use(await context.newPage());
    await context.close();
  },
});

export { expect };

/** Choose a color and size on a product page and add it to the cart (opens the drawer). */
export async function addToCart(page: Page, slug: string, color: string, size: string) {
  await page.goto(`/products/${slug}`);
  await page.getByRole('group', { name: 'Color' }).getByRole('button', { name: color }).click();
  await page
    .getByRole('group', { name: 'Size' })
    .getByRole('button', { name: size, exact: true })
    .click();
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByRole('dialog', { name: /Your cart/ })).toBeVisible();
}

const section = (page: Page, title: string) =>
  page.locator('section').filter({ has: page.getByRole('heading', { name: title, exact: true }) });

export async function chooseState(page: Page, state: string) {
  await section(page, 'Delivery address').getByRole('combobox', { name: 'State' }).click();
  await page.getByRole('option', { name: state, exact: true }).click();
}

/** Fill the guest checkout form with an Indian address. */
export async function fillCheckout(page: Page, email: string, state: string, pincode: string) {
  await page.goto('/checkout');
  const contact = section(page, 'Contact');
  await contact.getByLabel('Email').fill(email);
  await contact.getByLabel('Mobile number').fill(PHONE);

  const address = section(page, 'Delivery address');
  await address.getByLabel('Full name').fill('Test Buyer');
  await address.getByLabel('Mobile number').fill(PHONE);
  await address.getByLabel('PIN code').fill(pincode);
  await address.getByLabel('City / town').fill('Test City');
  await address.getByLabel('Flat, house no., building, street').fill('12 Test Street');
  await chooseState(page, state);
}

/** Place a Cash on Delivery order and return its number. */
export async function placeCodOrder(page: Page): Promise<string> {
  await page.getByRole('radio', { name: /Cash on Delivery/ }).check();
  await page.getByRole('button', { name: /^Place order/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Thank you, your order is confirmed' }),
  ).toBeVisible();
  return new URL(page.url()).searchParams.get('order')!;
}
