# ShopNest

Modular, white-label full-stack e-commerce built with Next.js, React, TypeScript, Postgres (Supabase) and pluggable cloud adapters. Launch profile: **India · clothing & footwear** (INR, IST, GST, Razorpay + COD, optional Shiprocket).

> **Status:** Phase 00 (foundation) done; database and features next. See [docs/phases/README.md](docs/phases/README.md).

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
| [docs/specs/](docs/specs/README.md) | What is built and how to extend it |
| [docs/phases/](docs/phases/README.md) | Phase-by-phase implementation plan + status |
| [.github/skills/](.github/skills/) | AI how-to workflows |

## Quick start

Requires Node 22 and pnpm 10.

```sh
pnpm install
cp .env.example .env   # fill in values
pnpm dev               # http://localhost:3000
```

To preview the UI without credentials, set `SKIP_ENV_VALIDATION=1` before `pnpm dev`. Full setup automation (`pnpm setup`) arrives in Phase 01 and is finalized in [Phase 13](docs/phases/phase-13-deployment.md).