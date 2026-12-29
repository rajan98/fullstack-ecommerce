---
name: deploy-go-live
description: "Set up, deploy, and take ShopNest live. Use when: first-time local setup, configuring Supabase, environment variables, pnpm setup/doctor failures, deploying to Vercel or Docker (Cloud Run, AWS), Razorpay keys and webhooks, enabling Shiprocket, GST/GSTIN go-live checks, cron jobs (IST vs UTC), custom domain, email DNS, running migrations in production, go-live checklist, or migrating to another cloud."
---

# Setup, Deploy & Go Live

Spec: `specs.md` §4 (env vars), §18 (India/GST). **Full guide: `docs/setup-and-go-live.md`** (keep it in step with any change to env vars, providers, flags or setup). Shiprocket: `docs/shiprocket.md`. Docker and other clouds are not built.

## Local setup
```
pnpm install
cp .env.example .env              # fill values; pnpm generate-secret for secrets; Razorpay TEST keys
# edit site.config.ts (name, logo, colors, GST, payments, shipping, features)
pnpm run setup --demo             # migrate → buckets → admin → demo data → doctor
pnpm dev
```
Local storage (`providers.storage: 'local'`) avoids Supabase Storage in development; Postgres is still needed.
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
Follow `docs/setup-and-go-live.md` §6 (production DB, `.env.prod` setup, Vercel Pro, region `bom1`), §7 (Resend, Razorpay, Google) and §8 (checklist).

## Enable Shiprocket (any time after P08)
Full steps and options: `docs/shiprocket.md`. No sandbox: every booking is real and charged.
1. Shiprocket → Settings → Additional Settings → API Users; pickup location nickname must equal `shipping.shiprocket.pickupLocation`, `shipping.pickup.pincode` = its PIN.
2. Env: `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_WEBHOOK_TOKEN`, `CRON_SECRET`.
3. Config: `providers.shipping: 'shiprocket'`; optional `shipping.rates: 'provider'`, `shipping.shiprocket.autoCreateShipment: true`.
4. Webhook URL `https://yourdomain/api/webhooks/shipping` (URLs containing `shiprocket`/`sr`/`kr` are refused), token type `x-api-key`.
5. `pnpm run doctor` → redeploy. Revert = set `providers.shipping: 'manual'`.

## Rules
- Never commit `.env*` files (except `.env.example`).
- Never run destructive DB commands in production without user confirmation.
