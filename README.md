# ShopNest

Modular, white-label full-stack e-commerce built with Next.js, React, TypeScript, Postgres (Supabase) and pluggable cloud adapters.

> **Status:** design complete, implementation not started. See [docs/phases/README.md](docs/phases/README.md).

## Highlights

- **One config file** — `site.config.ts` (created in Phase 00) controls name, logo, colors, font, currency, tax, shipping, navigation, feature flags and providers.
- **Feature flags** — wishlist, reviews, coupons, newsletter, banners, CMS pages, recently viewed, analytics, guest checkout.
- **Cloud-portable** — Postgres via Drizzle (Supabase → Cloud SQL/RDS by URL change); storage, payments and email behind adapters (Supabase/GCS/S3, Stripe/Razorpay/COD, Resend/SMTP).
- **Simple go-live** — `pnpm setup` and `pnpm doctor` (from Phase 01, finalized in Phase 12).

## Docs

| File | For |
|------|-----|
| [AGENTS.md](AGENTS.md) | AI agents: entry point, rules, where things are |
| [specs.md](specs.md) | Full technical specification |
| [docs/phases/](docs/phases/README.md) | Phase-by-phase implementation plan + status |
| [.github/skills/](.github/skills/) | AI how-to workflows |

## Quick start

Available after Phase 12 (see [phase-12-deployment.md](docs/phases/phase-12-deployment.md)).