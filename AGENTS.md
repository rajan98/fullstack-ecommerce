# AGENTS.md — ShopNest

> **AI entry point. Read this file first, then only what your task needs.**
> - Full spec (architecture, data model, contracts): [specs.md](specs.md) — sections numbered `§N`.
> - Phase plans + status: [docs/phases/README.md](docs/phases/README.md).
> - How-to workflows: skills in [.github/skills/](.github/skills/).
> Keep this file short (< 200 lines). Details belong in `specs.md`.

## 1. Project

ShopNest — modular, white-label e-commerce app. Next.js (App Router) + React + TypeScript, Postgres on Supabase via Drizzle, Better Auth, pluggable adapters for storage / payments / email / shipping. One config file (`site.config.ts`) rebrands the whole site. Optional features toggle via `config.features`.

**Launch profile:** India · clothing & footwear · INR (paise) · IST (`Asia/Kolkata`) · GST (CGST/SGST/IGST, config-driven slabs) · Razorpay + COD (each toggleable) · Shiprocket adapter (disabled by default; `manual` shipping active). Details: specs §18.

## 2. Current Status

| Item | Value |
|------|-------|
| Current phase | **None in progress.** Phase 14 (other clouds/vendors) is optional and not planned |
| Last completed phase | 13 — Setup & go-live docs (2026-12-29) · [guide](docs/setup-and-go-live.md); nothing is deployed, Docker not built |
| Next action | Owner's choice: try the app, rebrand, fix security findings #3–#6 |

**MVP checkpoint reached:** the store can sell, fulfil, refund and take returns. Razorpay and Shiprocket are **disabled** (no credentials yet; Shiprocket is untested against the live API). Email provider is `console`. No GSTIN set, so orders carry no GST.

**Before go-live:** open security findings #3–#6 ([review](docs/security-review.md)); trim the client bundle to get mobile Lighthouse ≥ 90 (specs §14); follow the [checklist](docs/setup-and-go-live.md).

(Full status table: [docs/phases/README.md](docs/phases/README.md))

## 3. Commands

> Commands become available as phases complete. Update this table when adding scripts.

| Command | Purpose | Available from |
|---------|---------|----------------|
| `pnpm dev` | Dev server | P00 |
| `pnpm build` / `pnpm start` | Production build / run | P00 |
| `pnpm lint` / `pnpm typecheck` / `pnpm format` / `pnpm format:check` | Quality | P00 |
| `pnpm test` / `pnpm test:watch` | Vitest (set `TEST_DATABASE_URL` for DB tests) | P00 |
| `pnpm test:e2e` | Playwright; run `pnpm build` first; remote dev DB needs `E2E_ALLOW_REMOTE_DB=true` ([testing](docs/specs/testing.md)) | P12 |
| `pnpm db:generate` | Generate SQL migration from schema changes | P01 |
| `pnpm db:migrate` | Apply migrations (uses `DIRECT_DATABASE_URL`) | P01 |
| `pnpm db:studio` | Drizzle Studio | P01 |
| `pnpm db:seed` | Demo fashion data (INR, Color × Size); `--large` / `--large-remove` for 1,000 perf products | P01 (extended per phase) |
| `pnpm db:reset` | Drop + re-migrate dev DB (`--seed`); needs `ALLOW_DB_RESET=true`, never prod | P01 |
| `pnpm run setup` | Idempotent: migrate → buckets → (`--demo` seed) → doctor; admin user in P02 | P01 (final P13) |
| `pnpm run doctor` | Validate config, env, DB, migrations, RLS, storage, email, payments, GST | P01 (final P13) |
| `pnpm create-admin` | Create/promote admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD` (also run by setup) | P02 |
| `pnpm generate-secret` | Random value for `BETTER_AUTH_SECRET` / `CRON_SECRET` | P13 |

Use `pnpm run` for `setup`/`doctor` — the bare forms are pnpm's own commands.

## 4. Directory Map (short)

| Path | What lives there |
|------|------------------|
| `site.config.ts` | ★ Branding, localization, catalog types, GST, shipping, payments, feature flags, providers |
| `.env` | Credentials (gitignored; user-provided dev Supabase). Never print or commit values |
| `src/config/` | Config schema/loader, env validation, feature helpers, fonts |
| `src/core/ports/` | Interfaces: `StorageProvider`, `PaymentProvider`, `EmailProvider`, `ShippingProvider` |
| `src/adapters/<kind>/` | Vendor implementations + `index.ts` factory (storage, payment, email, shipping) |
| `src/db/schema/` | Drizzle tables (one file per domain) |
| `src/modules/<name>/` | `module.ts` manifest, `service.ts`, `actions.ts`, `schemas.ts`, `components/` |
| `src/modules/tax/` | GST / simple / none tax engine (pure) |
| `src/modules/registry.ts` | All module manifests → navigation |
| `src/app/(shop)`, `(auth)`, `account`, `admin`, `api` | Routes (see specs §8) |
| `src/components/shared/{storefront,admin,forms,documents}` | ★ Reusable UI (catalog: specs §19) |
| `src/hooks/` | ★ Reusable client hooks (specs §19) |
| `src/lib/` | ★ Reusable helpers: `action`, `money`, `datetime`, `india/*`, `validation`, `db-helpers`, `cache-tags`… (specs §19) |
| `src/emails/` | React Email templates + `components/` building blocks |
| `scripts/` | db-migrate, db-reset, seed, setup, doctor (+ `lib/`) |
| `drizzle/` | SQL migrations (never edit applied ones) |
| `tests/contracts/`, `tests/helpers/`, `tests/e2e/` | Adapter contract suites · `makeConfig`, `withConfig` · Playwright specs |
| `docs/phases/` | Phase plans and status |
| `docs/specs/` | ★ What is built and how to extend it (read before editing an area) |
| `docs/shiprocket.md` | Store owner's Shiprocket setup |

Without `.env`, run the UI with `SKIP_ENV_VALIDATION=1`. Next.js docs for the installed version: `node_modules/next/dist/docs/`.

## 5. Golden Rules (MUST)

1. **No hardcoded branding/settings.** Name, logo, colors, currency, locale, timezone, tax rates, contact → `import { config } from '@/config'`.
2. **Vendor SDKs/APIs only in `src/adapters/**`.** Business code uses `getStorage()`, `getPayment(id)`, `getEmail()`, `getShipping()`.
3. **Mutations only via `defineAction`** in `src/modules/<m>/actions.ts` (validation + auth + feature check). Default auth is `'user'`; public actions must say `auth: 'public'`; staff/admin actions must say what to `audit`.
4. **Reads via `service.ts`** (`import 'server-only'`). Pages/components never import `db` directly.
5. **Money = integer paise; tax rates = basis points.** Format only with `formatMoney()`; dates only with `src/lib/datetime.ts` (IST). Never `toLocaleString()` directly.
6. **Store storage keys, never URLs.** Build URLs with `getStorage().getPublicUrl(key)`.
7. **Every new table:** `.enableRLS()`, timestamps, indexes on FKs. Never edit applied migrations.
8. **Optional features:** gate routes (`requireFeature`), UI (`<FeatureGate>`/`isEnabled`), actions (`feature:` option), nav (module manifest). Core code calls optional modules only behind `isEnabled()`.
9. **Server recomputes prices, GST and totals.** Never trust client-sent amounts. Orders/invoices use stored tax snapshots, never recompute.
10. **Secrets** only via `src/config/env.ts`; never in `site.config.ts`, never to client, never in logs.
11. **Reuse before you write.** Check specs §19 Shared Code Catalog first. Code needed by 2+ modules goes to a shared location + a §19 row in the same change (rule of two). Skill `shared-code`.
12. **Keep it simple.** No new abstractions/dependencies unless the phase file or spec asks for it; record deviations in specs §17.

## 6. Where to Find Things

| I need to… | Go to |
|------------|-------|
| Change name/logo/colors/flags/payments on-off | `site.config.ts` · skill `site-config` |
| Change GST rates/HSN/slabs, seller GSTIN/state | `site.config.ts` → `tax` · specs §18.3 |
| Enable Shiprocket | [docs/shiprocket.md](docs/shiprocket.md) · skill `deploy-go-live` |
| Delivery options, couriers, tracking, shipments admin | [docs/specs/shipping.md](docs/specs/shipping.md) · `src/modules/shipping/` |
| Wishlist, reviews, recently viewed, back-in-stock | [docs/specs/engagement.md](docs/specs/engagement.md) |
| Add a size/color/product type | `site.config.ts` → `catalog` · specs §3 |
| Database, storage, email, scripts how-tos | [docs/specs/data-and-adapters.md](docs/specs/data-and-adapters.md) |
| Add a config key | `src/config/schema.ts` · skill `site-config` · specs §3 |
| Add an env var | `src/config/env-schema.ts` + `.env.example` · specs §4 |
| Theme, layout, config, testing how-tos | [docs/specs/foundation.md](docs/specs/foundation.md) |
| Find/add a reusable helper/component/hook | specs §19 · skill `shared-code` |
| Add/toggle an optional feature | skill `add-feature-module` · specs §5 |
| Add a storage/payment/email/shipping provider | skill `add-provider-adapter` · specs §6 |
| Change the DB schema | skill `db-schema-change` · specs §7 |
| Add an admin list/form page | skill `admin-crud` · specs §13 · [docs/specs/admin-and-catalog.md](docs/specs/admin-and-catalog.md) |
| Products, variants, stock rules | [docs/specs/admin-and-catalog.md](docs/specs/admin-and-catalog.md) · `src/modules/catalog/` |
| Storefront pages, filters, search, caching, SEO | [docs/specs/storefront.md](docs/specs/storefront.md) · `src/modules/catalog/storefront*.ts` |
| Cart, add to cart, sign-in merge | [docs/specs/cart.md](docs/specs/cart.md) · `src/modules/cart/` |
| Checkout, payments, webhooks, expiry | [docs/specs/checkout.md](docs/specs/checkout.md) · `src/modules/checkout/` |
| Orders, refunds, invoices, returns, admin customers | [docs/specs/orders.md](docs/specs/orders.md) · `src/modules/{orders,returns}/` |
| Find a route | specs §8 |
| Write a server action | specs §9 · `src/lib/action.ts` |
| Auth, roles, protected pages, forms | specs §10 · [docs/specs/auth-and-accounts.md](docs/specs/auth-and-accounts.md) |
| Totals/GST/shipping math | specs §11, §18.3 · `src/modules/checkout/pricing.ts`, `src/modules/tax/engine.ts` |
| Invoices / credit notes | specs §18.4 · `src/components/shared/documents/` |
| Dashboard, reports, GST returns data, audit, product CSV | [docs/specs/reports.md](docs/specs/reports.md) · [docs/csv-format.md](docs/csv-format.md) |
| Order / return statuses | specs §12 · `src/modules/orders/state.ts`, `src/modules/returns/state.ts` |
| Dates / IST / financial year | specs §18.1 · `src/lib/datetime.ts` |
| Cache tags | specs §14 · `src/lib/cache-tags.ts` |
| Rate limits, CSP, logging | [docs/specs/security.md](docs/specs/security.md) · specs §15 |
| Write or run tests | [docs/specs/testing.md](docs/specs/testing.md) · specs §16 |
| Deploy / go live, new environment, what's switchable | [docs/setup-and-go-live.md](docs/setup-and-go-live.md) · skill `deploy-go-live` |
| Implement the next phase | skill `implement-phase` |

## 7. Skills (`.github/skills/`)

| Skill | Use when |
|-------|----------|
| `implement-phase` | Starting/continuing any phase from `docs/phases/` |
| `site-config` | Rebranding, payments/shipping/GST/catalog settings, adding config keys |
| `shared-code` | Before writing any helper/component/hook/schema; moving duplicated code to shared |
| `add-feature-module` | Creating a new toggleable feature module |
| `add-provider-adapter` | Adding storage/payment/email/shipping vendor (GCS, S3, Stripe, SMTP, Shiprocket…) |
| `db-schema-change` | Adding/changing tables, columns, indexes, seeds |
| `admin-crud` | Building admin list/create/edit pages |
| `deploy-go-live` | Setup, deployment, going live, cloud migration |

## 8. Doc Update Protocol (after every task)

1. Phase file: tick acceptance criteria; add **Implementation notes** (deviations, gotchas) at the bottom.
2. `docs/phases/README.md`: update status row.
3. This file: §2 status, §3 commands (if new scripts), §4/§6 (if new locations), §9 changelog (1 line).
4. `specs.md`: update affected sections; add a §17 decision row for any deviation or new decision; add §19 rows for new shared code.
5. `docs/specs/<area>.md`: create/update the implementation spec (where things are, how to, gotchas) and list it in `docs/specs/README.md`.
6. Keep entries terse — tables and bullets, no prose. Write clean, readable code.

## 9. Changelog (latest first, keep last 15)

| Date | Phase | Change |
|------|-------|--------|
| 2026-12-29 | 13 | [Setup and go-live guide](docs/setup-and-go-live.md), `generate-secret`, `setup` adds policy pages without `--demo`, CI uses keyless providers |
| 2026-12-29 | 12 | Hardening: security review + fixes, rate limits, CSP/headers, cleanup cron, log redaction, performance, Playwright + axe suite, CI `e2e` job; migration `0011` |
| 2026-12-29 | 11 | Admin dashboard, sales + GST reports with CSV, product CSV import/export, audit log, settings page, analytics (off); DB pipelining fix; migration `0010` |
| 2026-12-29 | 10 | Coupons (checkout + GST), newsletter double opt-in + CSV, home banners carousel, CMS pages + contact form (seeded templates); migration `0009` |
| 2026-12-29 | 09 | Optional modules: wishlist, reviews (moderation, ratings, fit), recently viewed, back-in-stock emails; `features-off` test; migration `0008` |
| 2026-12-29 | 08 | Shiprocket adapter (off), courier booking/pickup/labels, `/admin/shipments`, tracking webhook + sync cron, `docs/shiprocket.md`; migration `0007` |
| 2026-12-29 | 07 | Admin orders, shipments, refunds + credit notes, invoices/packing slips, buyer order pages + guest lookup, returns & exchanges, status emails, admin customers; migration `0006` |
| 2026-12-29 | 06 | Checkout: GST engine, pricing, COD + Razorpay (off), orders + FY invoices, webhook, expiry cron, order emails; migration `0005` |
| 2026-12-29 | 05 | Cart: guest/user carts, add to cart (PDP + quick add), drawer, `/cart`, sign-in merge; migration `0004` |
| 2026-12-29 | 04 | Storefront: home, listings + filters, category and product pages, search + suggestions, manual shipping (PIN check), SEO; search migration `0003` |
| 2026-12-29 | 03 | Admin shell + shared admin kit (DataTable, ImageUploader…), categories, size charts, products with Color × Size variants, inventory adjustments; `react-markdown` |
| 2026-12-29 | 02 | Better Auth + roles, auth pages, account (profile, addresses, security), `defineAction`, shared form kit, `create-admin` |
| 2026-12-29 | 01 | Drizzle catalog schema + migrations, storage (Supabase/local) & email (console/Resend) adapters, seed/setup/doctor/reset, `/api/health`; Razorpay off |
| 2026-12-29 | 00 | Foundation built: Next 16 + Cache Components, `site.config.ts` + validation, env checks, India toolkit, theme/shell, CI; new `docs/specs/` |
| 2026-12-29 | Design | India + fashion profile: Razorpay/COD in P06, GST engine + invoices (§18), IST, Shiprocket as new P08 (old 08–13 → 09–14), returns/exchanges, back-in-stock, Shared Code Catalog (§19), skill `shared-code` |
