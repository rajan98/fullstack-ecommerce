# ShopNest

Modular, white-label full-stack e-commerce built with Next.js, React, TypeScript, Postgres (Supabase) and pluggable cloud adapters. Launch profile: **India · clothing & footwear** (INR, IST, GST, Razorpay + COD, optional Shiprocket).

> **Status:** Phases 00–13 done (13 as documentation; nothing is deployed yet). See [docs/phases/README.md](docs/phases/README.md).
>
> **Setting up or going live?** Follow [docs/setup-and-go-live.md](docs/setup-and-go-live.md).

## Highlights

- **One config file** — `site.config.ts` (created in Phase 00) controls name, logo, colors, font, localization (INR/IST), GST classes & slabs, product types/sizes/colors, shipping, payments on/off, navigation, feature flags and providers.
- **India-ready** — GST engine (CGST/SGST/IGST, inclusive pricing, HSN), FY-based tax invoices & credit notes, PIN/mobile/GSTIN validation, Razorpay (UPI/cards/netbanking) + COD, Shiprocket adapter (disabled until enabled).
- **Feature flags** — wishlist, reviews, coupons, newsletter, banners, CMS pages, recently viewed, returns & exchanges, back-in-stock, analytics, guest checkout.
- **Cloud-portable** — Postgres via Drizzle (Supabase → Cloud SQL/RDS by URL change); storage, payments, email and shipping behind adapters.
- **Reusable by design** — shared helpers/components catalogued in specs §19.
- **Simple go-live** — `pnpm run setup`, `pnpm run doctor` and one [setup and go-live guide](docs/setup-and-go-live.md).

## Docs

| File | For |
|------|-----|
| [docs/setup-and-go-live.md](docs/setup-and-go-live.md) | New project, environment variables, what's mandatory or switchable, deploying |
| [AGENTS.md](AGENTS.md) | AI agents: entry point, rules, where things are |
| [specs.md](specs.md) | Full technical specification |
| [docs/specs/](docs/specs/README.md) | What is built and how to extend it |
| [docs/phases/](docs/phases/README.md) | Phase-by-phase implementation plan + status |
| [.github/skills/](.github/skills/) | AI how-to workflows |

## Quick start

Requires Node 22, pnpm 10 and a **development** Supabase project.

```sh
pnpm install
cp .env.example .env      # fill in values (see below)
pnpm run setup --demo     # migrate, buckets, admin (ADMIN_EMAIL/PASSWORD), demo products, check
pnpm dev                  # http://localhost:3000
```

| `.env` value | Where in Supabase |
|--------------|-------------------|
| `DATABASE_URL` | Connect → **Transaction pooler** (port 6543) |
| `DIRECT_DATABASE_URL` | Connect → **Session pooler** (port 5432) |
| `SUPABASE_URL` | Project URL (`https://<ref>.supabase.co`) |
| `SUPABASE_SECRET_KEY` | Project Settings → API Keys → secret key (`sb_secret_…`) |
| `BETTER_AUTH_SECRET`, `CRON_SECRET` | Your own random strings: `pnpm generate-secret` |

Razorpay and Resend are off by default (`site.config.ts`); add their keys and switch them on when ready. To preview the UI without credentials, set `SKIP_ENV_VALIDATION=1` before `pnpm dev`. `pnpm run doctor` checks the setup at any time.

## Payments (Razorpay test mode)

Checkout offers Cash on Delivery out of the box. To add online payments:

1. In the Razorpay dashboard (**Test mode**), create API keys and put `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and a self-chosen `RAZORPAY_WEBHOOK_SECRET` in `.env`.
2. Turn on **automatic capture** (Account & Settings → Payment capture).
3. Add a webhook to `https://<public-url>/api/webhooks/razorpay` with the same secret and events `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`. Razorpay can't reach `localhost` and blocks some tunnel domains (e.g. `ngrok.io`); use a staging deploy or a tunnel such as zrok.
4. Set `payments.razorpay.enabled: true` in `site.config.ts` and pay with Razorpay's test UPI ID or cards.

To charge GST, set `tax.gst.gstin` in `site.config.ts`. Unpaid orders are cancelled by the cron in `vercel.json` (needs `CRON_SECRET`).