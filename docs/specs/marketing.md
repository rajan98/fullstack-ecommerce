# Marketing & content (Phase 10)

Four optional modules: coupons, newsletter, banners, CMS pages + contact form. Each has its own flag in `site.config.ts` (tables are always migrated).

## Where things are

| Module (`src/modules/…`) | Flag | Contents | Shown in |
|--------------------------|------|----------|----------|
| `coupons/` | `coupons` | `rules` (pure `checkCoupon`), `service` (validate, redeem, release, admin), `cookie` (`checkout_coupon`), `actions`, `components/{storefront/CouponBox,admin/CouponForm}` | Checkout summary, `/admin/coupons` (admin) |
| `newsletter/` | `newsletter` | `service` (double opt-in, export), `actions`, `components/{NewsletterForm,NewsletterTokenButton,NewsletterLinkPage}` | Footer, `/newsletter/{confirm,unsubscribe}`, `/admin/newsletter` (admin), `/api/admin/newsletter/export` |
| `banners/` | `banners` | `service` (CRUD, order, image delete), `actions`, `components/{storefront/{HomeHero,HeroCarousel},admin/{BannerForm,BannerSortList}}` | Home, `/admin/banners` (staff) |
| `cms/` | `cmsPages` | `service`, `cache`, `actions`, `components/{storefront/{ContactForm,FooterPages},admin/PageForm}` | `/pages/[slug]`, `/contact`, footer, sitemap, `/admin/pages` (staff) |

Tables: `src/db/schema/marketing.ts` (coupons, redemptions, subscribers), `content.ts` (banners, pages). Emails: `NewsletterConfirm`, `ContactMessage` (sent by `notifications/send.ts`). Page templates: `scripts/lib/seed-pages.ts` (run by `pnpm db:seed`, never overwrites a slug).

## Coupons

| Rule | Where |
|------|-------|
| The code is kept in an httpOnly cookie; `getQuote` and `placeOrder` re-check it every time | `coupons/cookie.ts`, `checkout/service.ts` |
| Discount is split across eligible lines **before** GST, so a line can drop to a lower slab | `checkout/pricing.ts` |
| Choosing a category includes its subcategories | `validateCoupon` |
| `redeemCoupon` runs inside the order transaction: the `used_count` update locks the row, so the last use and the per-customer limit are race-safe | `coupons/service.ts` |
| Per-customer limit matches the account **or** the email | `byBuyer` |
| Cancelling an order (any path, including expiry) gives the use back | `orders/service.ts` → `releaseCoupon` |
| Returns and refunds do **not** give the use back | — |
| Used coupons can't be deleted; turn them off | `deleteCoupon` |
| A code that saves nothing on an order (shipping already free) isn't redeemed | `priceOrder` |
| The cookie is cleared only once an order is confirmed, so an abandoned online payment keeps the code | `checkout/actions.ts` |
| Dates are whole IST days, both inclusive | `lib/schedule.ts` |

## How to

- **New coupon type:** add to `coupons/labels.ts` + enum in `marketing.ts` (migration), handle it in `calculateTotals` and `checkCoupon`, extend `CouponForm`.
- **New page template:** add it to `scripts/lib/seed-pages.ts`; for a new footer column link use `navigation.footer` in `site.config.ts`.
- **Schedule something else (from/to days):** `dayFieldSchema`, `checkDayOrder`, `toSchedule`, `isLive`, `scheduleStatus` from `lib/schedule.ts`.
- **Another public form:** `honeypotSchema` + `<Honeypot>`; return success without acting when it's filled.

## Gotchas

- A guest's checkout preview has no email yet, so "You have already used this code" appears when they place the order; signed-in buyers see it at once.
- Newsletter `subscribe` always reports success (no address probing) and waits 5 minutes before emailing a pending address again. Confirm/unsubscribe need a button press, so mail scanners that open links change nothing.
- Banners are cached (`tags.banners`) but dates are checked on every request; `HomeHero` must stay inside `Suspense`.
- Footer links to `/pages/*` and `/contact` from `site.config.ts` are hidden when `cmsPages` is off.
- The seeded pages end with "Template text: review and edit it before launch." Edit them in `/admin/pages`.
- Contact and newsletter forms aren't rate limited until Phase 12.
