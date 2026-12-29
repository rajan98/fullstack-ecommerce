---
name: deploy-go-live
description: "Set up, deploy, and take ShopNest live. Use when: first-time local setup, configuring Supabase, environment variables, pnpm setup/doctor failures, deploying to Vercel or Docker (Cloud Run, AWS), Stripe webhooks, cron jobs, custom domain, email DNS, running migrations in production, go-live checklist, or migrating to another cloud."
---

# Setup, Deploy & Go Live

Spec: `specs.md` §4 (env vars). Detailed guides (after Phase 12): `docs/deploy-vercel.md`, `docs/deploy-docker.md`, `docs/go-live-checklist.md`, `docs/cloud-migration.md` (Phase 13).

## Local setup
```
pnpm install
cp .env.example .env.local        # fill values; pnpm generate-secret for secrets
# edit site.config.ts (name, logo, colors, currency, features, providers)
pnpm setup --demo                 # doctor → migrate → buckets → admin → demo data
pnpm dev
```
No cloud yet? Set `providers.storage: 'local'`, `providers.email: 'console'`, `providers.payments: ['cod']` and use `docker compose up db` for Postgres.

## Supabase values
| Env | Where in Supabase dashboard |
|-----|-----------------------------|
| `DATABASE_URL` | Connect → Transaction pooler (port 6543) |
| `DIRECT_DATABASE_URL` | Connect → Direct or Session pooler (port 5432) |
| `SUPABASE_URL` | Project settings → API → URL |
| `SUPABASE_SECRET_KEY` | Project settings → API keys → secret/service role (server only) |

## Troubleshooting `pnpm doctor`
| ✗ Message | Fix |
|-----------|-----|
| env var missing for provider X | Add it, or switch provider in `site.config.ts` |
| DB unreachable | Check URL/password; pooler URL for runtime, direct for migrations |
| prepared statement errors | Runtime client must use `prepare: false` with transaction pooler |
| table without RLS | Add `.enableRLS()` to the table, generate + migrate |
| bucket missing | `pnpm setup` (runs `ensureBuckets`) |

## Deploy (Vercel + Supabase)
1. Separate Supabase project for production (and staging for previews).
2. Run migrations against prod: GitHub Action `migrate.yml` (preferred) or `pnpm db:migrate` with prod `DIRECT_DATABASE_URL`.
3. Vercel: import repo, set all env vars for the selected providers, `NEXT_PUBLIC_SITE_URL=https://yourdomain`.
4. Stripe dashboard → webhook `https://yourdomain/api/webhooks/stripe` (events: checkout.session.completed, checkout.session.expired, checkout.session.async_payment_failed, charge.refunded) → `STRIPE_WEBHOOK_SECRET` → redeploy.
5. Crons from `vercel.json` (`/api/cron/expire-orders`, `/api/cron/cleanup`) need `CRON_SECRET`.
6. Domain + email DNS (SPF, DKIM, DMARC) for the email provider.
7. `pnpm create-admin` against prod (or via `pnpm setup`).

## Deploy (Docker: Cloud Run / ECS / VM)
`docker build -t shopnest .` → run with env → run migrations as a one-off job → schedule cron URLs with Cloud Scheduler / EventBridge using `Authorization: Bearer $CRON_SECRET`.

## Go live
Follow `docs/go-live-checklist.md` fully: live payment keys + webhook, test order + refund, legal pages, contact info, email domain verified, backups, uptime check on `/api/health`, remove demo data.

## Rules
- Never commit `.env*` files (except `.env.example`).
- Never run destructive DB commands in production without user confirmation.
