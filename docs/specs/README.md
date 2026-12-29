# Implementation Specs

> **For AI agents:** these describe **what is actually built** and how to extend it.
> [../../specs.md](../../specs.md) is the design (what should exist); [../phases/](../phases/README.md) is the plan and status.
> Read the file for the area you touch before writing code.

| Spec | Covers | Built in |
|------|--------|----------|
| [foundation.md](foundation.md) | Project setup, config, env, feature flags, theme, layout, shared helpers, testing, Next 16 gotchas | Phase 00 |
| [data-and-adapters.md](data-and-adapters.md) | Database, migrations, scripts, storage & email adapters, health, demo data | Phase 01 |
| [auth-and-accounts.md](auth-and-accounts.md) | Sign-in flows, roles, `defineAction`, account area, form kit | Phase 02 |
| [admin-and-catalog.md](admin-and-catalog.md) | Admin shell, DataTable, uploader, products/variants, categories, size charts, inventory | Phase 03 |
| [storefront.md](storefront.md) | Public pages, filters, search, caching, product page, shipping check, SEO | Phase 04 |
| [cart.md](cart.md) | Carts, guest cookie, sign-in merge, drawer and cart page | Phase 05 |
| [checkout.md](checkout.md) | GST, pricing, checkout, COD/Razorpay, orders, webhooks, expiry, emails | Phase 06 |
| [orders.md](orders.md) | Fulfilment, refunds, credit notes, documents, buyer pages, returns, admin customers | Phase 07 |
| [shipping.md](shipping.md) | Delivery options, manual and Shiprocket shipping, webhooks, tracking sync, shipments admin | Phase 08 |
| [engagement.md](engagement.md) | Wishlist, reviews, recently viewed, back-in-stock; feature-module examples | Phase 09 |
| [marketing.md](marketing.md) | Coupons, newsletter, banners, CMS pages, contact form | Phase 10 |
| [reports.md](reports.md) | Dashboard, sales & GST reports, CSV export/import, audit log, settings, analytics | Phase 11 |
| [security.md](security.md) | Rate limits, security headers, log redaction, cleanup cron, observability | Phase 12 |
| [testing.md](testing.md) | Unit, integration and Playwright E2E tests, CI | Phase 12 |

## Writing a spec

Each phase adds or updates one file per area (e.g. `data-and-adapters.md`, `auth.md`). Keep it short:

1. **Where things are** — path → purpose table.
2. **How to** — the common changes, as short steps or snippets.
3. **Gotchas** — anything that surprised you or would break silently.

Add the file to the table above.
