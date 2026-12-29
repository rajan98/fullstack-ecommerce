# ShopNest

Modular, white-label full-stack e-commerce built with Next.js, React, TypeScript, Postgres (Supabase) and pluggable cloud adapters. Launch profile: **India · clothing & footwear** (INR, IST, GST, Razorpay + COD, optional Shiprocket).

> **Status:** design complete, implementation not started. See [docs/phases/README.md](docs/phases/README.md).

## Highlights

- **One config file** — `site.config.ts` (created in Phase 00) controls name, logo, colors, font, localization (INR/IST), GST classes & slabs, product types/sizes/colors, shipping, payments on/off, navigation, feature flags and providers.
- **India-ready** — GST engine (CGST/SGST/IGST, inclusive pricing, HSN), FY-based tax invoices & credit notes, PIN/mobile/GSTIN validation, Razorpay (UPI/cards/netbanking) + COD, Shiprocket adapter (disabled until enabled).
- **Feature flags** — wishlist, reviews, coupons, newsletter, banners, CMS pages, recently viewed, returns & exchanges, back-in-stock, analytics, guest checkout.
- **Cloud-portable** — Postgres via Drizzle (Supabase → Cloud SQL/RDS by URL change); storage, payments, email and shipping behind adapters.
- **Reusable by design** — shared helpers/components catalogued in specs §19.
- **Simple go-live** — `pnpm setup` and `pnpm doctor` (from Phase 01, finalized in Phase 12).

## Docs

| File | For |
|------|-----|
| [AGENTS.md](AGENTS.md) | AI agents: entry point, rules, where things are |
| [specs.md](specs.md) | Full technical specification |
| [docs/phases/](docs/phases/README.md) | Phase-by-phase implementation plan + status |
| [.github/skills/](.github/skills/) | AI how-to workflows |

## Quick start

Available after Phase 13 (see [phase-13-deployment.md](docs/phases/phase-13-deployment.md)).