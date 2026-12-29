---
name: deploy-go-live
description: "Set up, deploy, and take ShopNest live. Use when: first-time local setup, configuring Supabase, environment variables, pnpm setup/doctor failures, deploying to Vercel or Docker (Cloud Run, AWS), Razorpay keys and webhooks, enabling Shiprocket, GST/GSTIN go-live checks, cron jobs (IST vs UTC), custom domain, email DNS, running migrations in production, go-live checklist, or migrating to another cloud."
---

# Setup, Deploy & Go Live

Spec: `specs.md` §4 (env vars), §18 (India/GST). Detailed guides (after Phase 13): `docs/deploy-vercel.md`, `docs/deploy-docker.md`, `docs/go-live-checklist.md`, `docs/shiprocket.md` (P08), `docs/cloud-migration.md` (P14).

## Local setup
```
pnpm install
cp .env.example .env              # fill values; pnpm generate-secret for secrets; Razorpay TEST keys
# edit site.config.ts (name, logo, colors, GST, payments, shipping, features)
pnpm run setup --demo             # migrate → buckets → demo data → doctor (admin user from P02)
pnpm dev
```
No cloud yet? Set `providers.storage: 'local'`, `providers.email: 'console'`, `payments.razorpay.enabled: false` (COD only) and use `docker compose up db` for Postgres.
Dev DB is disposable: `ALLOW_DB_RESET=true pnpm db:reset --seed`.
`pnpm setup` / `pnpm doctor` without `run` are pnpm's own commands.

## Supabase values
| Env | Where in Supabase dashboard |
|-----|-----------------------------|
| `DATABASE_URL` | Connect → Transaction pooler (port 6543) |
| `DIRECT_DATABASE_URL` | Connect → Session pooler (port 5432); the direct connection is IPv6-only |
| `SUPABASE_URL` | Project settings → API → URL |
| `SUPABASE_SECRET_KEY` | Project settings → API keys → secret/service role (server only) |

## Troubleshooting `pnpm run doctor`
| ✗ Message | Fix |
|-----------|-----|
| env var missing for provider X | Add it, or switch provider in `site.config.ts` |
| DB unreachable | Check URL/password; pooler URL for runtime, direct for migrations |
| prepared statement errors | Runtime client must use `prepare: false` with transaction pooler |
| table without RLS | Add `.enableRLS()` to the table, generate + migrate |
| bucket missing | `pnpm run setup` (runs `ensureBuckets`) |

## Deploy (Vercel + Supabase)
1. Separate Supabase project for production (region ap-south-1 Mumbai) and staging for previews. Vercel function region `bom1`.
2. Run migrations against prod: GitHub Action `migrate.yml` (preferred) or `pnpm db:migrate` with prod `DIRECT_DATABASE_URL`.
3. Vercel: import repo, set all env vars for the selected providers, `NEXT_PUBLIC_SITE_URL=https://yourdomain`.
4. Razorpay dashboard (after KYC) → live API keys → webhook `https://yourdomain/api/webhooks/razorpay` (events: payment.captured, payment.failed, order.paid, refund.processed) with secret → `RAZORPAY_WEBHOOK_SECRET` → redeploy.
5. Crons from `vercel.json` (`/api/cron/expire-orders`, `/api/cron/sync-shipments`, `/api/cron/cleanup`) need `CRON_SECRET`. Schedules are UTC (IST = UTC+5:30).
6. Domain + email DNS (SPF, DKIM, DMARC) for the email provider.
7. `pnpm create-admin` against prod (or via `pnpm run setup`).
8. GST: set `tax.gst.gstin` + `stateCode`, have a CA verify classes/HSN/slabs, review a test invoice.

## Enable Shiprocket (any time after P08)
Full steps and options: `docs/shiprocket.md`. No sandbox: every booking is real and charged.
1. Shiprocket → Settings → Additional Settings → API Users; pickup location nickname must equal `shipping.shiprocket.pickupLocation`, `shipping.pickup.pincode` = its PIN.
2. Env: `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_WEBHOOK_TOKEN`, `CRON_SECRET`.
3. Config: `providers.shipping: 'shiprocket'`; optional `shipping.rates: 'provider'`, `shipping.shiprocket.autoCreateShipment: true`.
4. Webhook URL `https://yourdomain/api/webhooks/shipping` (URLs containing `shiprocket`/`sr`/`kr` are refused), token type `x-api-key`.
5. `pnpm run doctor` → redeploy. Revert = set `providers.shipping: 'manual'`.

## Deploy (Docker: Cloud Run / ECS / VM)
`docker build -t shopnest .` → run with env → run migrations as a one-off job → schedule cron URLs with Cloud Scheduler / EventBridge using `Authorization: Bearer $CRON_SECRET`.

## Go live
Follow `docs/go-live-checklist.md` fully: Razorpay live keys + webhook, test UPI order + refund + credit note, GSTIN & invoice review, legal pages + grievance officer, contact info, email domain verified, backups, uptime check on `/api/health`, remove demo data.

## Rules
- Never commit `.env*` files (except `.env.example`).
- Never run destructive DB commands in production without user confirmation.
