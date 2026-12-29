import siteConfig from '../../site.config';
import { getStateByGstCode } from '../../src/lib/india/states';
import { GUEST_EMAIL, PRODUCTS } from './support/data';
import {
  addToCart,
  chooseState,
  expect,
  fillCheckout,
  placeCodOrder,
  test,
} from './support/fixtures';

const { mode, gst } = siteConfig.tax;

test.skip(mode !== 'gst' || !gst.gstin, 'Needs tax.mode "gst" with a seller GSTIN');

test('charges CGST+SGST within the state and IGST across states', async ({ page }) => {
  const home = getStateByGstCode(gst.stateCode)!.name;
  const away = home === 'Maharashtra' ? 'Karnataka' : 'Maharashtra';
  // With inclusive prices the tax is a note under the total (rendered for phone and desktop).
  const taxNote = page
    .getByText(/^Includes .* GST \(/)
    .locator('visible=true')
    .first();

  await addToCart(page, PRODUCTS.tee.slug, 'White', 'M');
  await fillCheckout(page, GUEST_EMAIL, home, '560001');
  await expect(taxNote).toContainText('CGST');
  await expect(taxNote).toContainText('SGST');
  await expect(taxNote).not.toContainText('IGST');

  await chooseState(page, away);
  await page.getByLabel('PIN code').fill('400001');
  await expect(taxNote).toContainText('IGST');
  await expect(taxNote).not.toContainText('CGST');

  const orderNumber = await placeCodOrder(page);
  await page.goto(`/orders/${orderNumber}/invoice`);
  await expect(page.getByText('Tax Invoice').first()).toBeVisible();
  await expect(page.getByRole('columnheader', { name: /IGST/ }).first()).toBeVisible();
});
