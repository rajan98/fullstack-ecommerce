# Phase 10 — Optional Features II: Coupons, Newsletter, Banners, CMS Pages

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| done | 07 | `implement-phase`, `add-feature-module`, `db-schema-change`, `admin-crud`, `shared-code` | §5, §7.2 (Marketing & content), §11, §18.3, §19 |

## Goal

Four toggleable marketing/content modules: coupons integrated into the pricing engine, double-opt-in newsletter, homepage banners, and CMS pages with a contact form.

## Scope

**In:** `coupons`, `newsletter`, `banners`, `cms` modules with admin CRUD and storefront UI.
**Out:** sending newsletter campaigns (export CSV only), automatic promotions (BOGO), rich-text WYSIWYG (markdown only).

## Tasks

### 10.1 Coupons (`features.coupons`, admin only)
- Schema `src/db/schema/marketing.ts`: `coupons`, `coupon_redemptions`.
- Service: `validateCoupon(code, { subtotal, lines, userId, email })` → discount input for `pricing.ts` or `AppError` with reason (expired, not started, min subtotal, usage limit, per-customer limit, inactive, no eligible items); `redeem(tx, couponId, orderId, …)` increments `used_count` with conditional update (`decrementIfAvailable`-style helper from `lib/db-helpers.ts`). Validity dates compared in IST.
- GST interplay: discount is allocated to lines by `allocateDiscount` **before** tax, so per-unit value may drop into a lower GST slab — covered by tax engine tests; invoice shows per-line discount.
- Checkout integration (behind `isEnabled('coupons')`): coupon input in order summary → `applyCoupon` action stores code in an httpOnly cookie `checkout_coupon`; `previewTotals` and `placeOrder` re-validate and pass discount to `calculateTotals`; redemption inserted inside the order TX; `orders.coupon_code` set. Cancelled orders release usage (decrement `used_count`, delete redemption).
- Admin `/admin/coupons`: CRUD (code uppercase unique, type, value via `MoneyInput`/percent, limits, dates, category scope multi-select, active), usage stats.

### 10.2 Newsletter (`features.newsletter`)
- Schema: `newsletter_subscribers`.
- Footer form → `subscribe` action (`auth: 'public'`, honeypot field) → status `pending` + token → confirmation email → `/newsletter/confirm?token=` → `subscribed`. Every email has `/newsletter/unsubscribe?token=`.
- Admin `/admin/newsletter` (admin): list, filter by status, CSV export (route handler with role check).

### 10.3 Banners (`features.banners`)
- Schema `src/db/schema/content.ts`: `banners`.
- Admin `/admin/banners`: CRUD with image upload (storage adapter), CTA, schedule (starts/ends), active, drag reorder.
- Home: `HeroCarousel` (accessible: pause button, keyboard, reduced-motion respects) showing active & in-window banners; falls back to config hero when none/disabled. Cache tag `banners`.

### 10.4 CMS pages (`features.cmsPages`)
- Schema: `pages`.
- Admin `/admin/pages`: CRUD (slug, title, markdown body with preview, published, show in footer, SEO).
- Storefront `/pages/[slug]` (sanitized markdown), footer automatically appends published pages with `show_in_footer`. Sitemap includes published pages.
- Seed (template text using `config.site.name`, `config.contact`, `config.legal`): About, Shipping Policy, Returns & Exchanges (`/pages/returns`, uses `featureOptions.returns.windowDays`), Privacy Policy, Terms of Service, Grievance Redressal (grievance officer details — Consumer Protection (E-Commerce) Rules 2020). Mark as templates to be reviewed by the business.
- `/contact` page: form (name, email, subject, message, honeypot) → `sendContactMessage` action → email to `config.notifications.adminEmails` with reply-to.

## Files

Create: `src/db/schema/{marketing,content}.ts`, `src/modules/{coupons,newsletter,banners,cms}/**`, `src/app/admin/{coupons,newsletter,banners,pages}/**`, `src/app/(shop)/{pages/[slug],contact,newsletter/confirm,newsletter/unsubscribe}/**`, emails (`NewsletterConfirm`, `ContactMessage`), tests.
Modify: `checkout/service.ts`, checkout summary UI, `Footer`, home page, `sitemap.ts`, seed.

## Acceptance criteria

- [x] Coupon rules enforced (each reason has a clear message); totals and GST correct after discount allocation; usage limit safe under concurrency; cancelled order releases usage.
- [x] Newsletter double opt-in + unsubscribe work; CSV export admin-only.
- [x] Banners schedule correctly; home falls back to config hero.
- [x] CMS pages render sanitized markdown, appear in footer and sitemap.
- [x] Contact form sends email; honeypot blocks bots.
- [x] Each flag off → its UI/routes/actions/nav vanish; checkout still works without coupons (flags-off test extended).

## Tests

Coupon validation matrix, pricing with each coupon type, redemption concurrency, newsletter token flow, banner scheduling query, markdown sanitization (script tags stripped), flags-off test updated.

## Docs to update

AGENTS.md §2, §9 · specs.md §7.2, §11 (coupon integration details), §19 · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-10-marketing-content.md.
Read AGENTS.md, specs.md §5, §7.2 (Marketing & content), §11, §18.3, §19, and skills add-feature-module + admin-crud.
```

## Implementation notes

- `validateCoupon(code, lines, buyer)`; `getQuote` (preview) and `placeOrder` re-validate. A guest's per-customer limit is only known once they enter an email (i.e. on placing).
- Usage is counted by `redeemCoupon`'s conditional update in the order TX; releases happen for cancellations only (incl. expired orders), not returns.
- New shared code: `lib/schedule.ts`, `lib/csv.ts`, `lib/uploads.ts`, `forms/MarkdownField`, `forms/Honeypot`, `slugSchema`/`honeypotSchema` in `lib/validation.ts`.
- CMS templates live in `scripts/lib/seed-pages.ts` (inserted by `pnpm db:seed`); they need the owner's (legal) review.
- Migration `0009_marketing_content`. Details: [docs/specs/marketing.md](../specs/marketing.md).
- Follow-ups for P12: rate limit the contact, newsletter and apply-coupon actions.
