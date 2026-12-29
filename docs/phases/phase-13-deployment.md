# Phase 13 — Setup Automation, Deployment & Go-Live

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| done (documentation; see Implementation notes) | 12 | `implement-phase`, `deploy-go-live` | §4, §15, §18 |

## Goal

Make "clone → configure → live" simple and repeatable: finalized `pnpm run setup`/`pnpm run doctor`, Vercel + Supabase production guide (Mumbai region), Docker image for any cloud, CI/CD for migrations, and an India-specific go-live checklist.

## Scope

**In:** setup/doctor polish, `.env.example` final, Vercel deploy, Docker + compose, migration workflow, README quick start, go-live checklist, backup notes.
**Out:** GCS/S3/Stripe/SMTP adapters (P14).

## Tasks

### 13.1 Setup & doctor (final)
- `pnpm run setup` (idempotent): 1) load `.env`/`.env.local`, 2) `doctor --pre` (config + env), 3) migrate, 4) `ensureBuckets()`, 5) create admin, 6) `--demo` seed, 7) final `doctor` summary. Clear colored output with next steps.
- `pnpm run doctor`: config valid, env per provider, DB reachable, migrations up to date, RLS on all tables, buckets exist & public bucket readable, email provider send test (`--send-test-email to@x`), Razorpay keys valid + mode (test/live) shown, Shiprocket login (if selected), GST sanity (`tax.mode='gst'` with empty GSTIN in production → warning; seller state code valid), legal/grievance officer filled, `NEXT_PUBLIC_SITE_URL` https in production, `CRON_SECRET` set.
- `pnpm generate-secret` helper prints a random `BETTER_AUTH_SECRET` / `CRON_SECRET`.

### 13.2 Vercel + Supabase (default path)
- `docs/deploy-vercel.md`: create Supabase prod project (region **ap-south-1 Mumbai**; enable PITR/backups if plan allows) → Vercel function region `bom1` (Mumbai) → run `pnpm run setup` against prod env (CI job preferred) → import repo in Vercel → set env vars (table) → deploy → Razorpay dashboard: live keys, webhook `https://domain/api/webhooks/razorpay` with events `payment.captured`, `payment.failed`, `order.paid`, `refund.processed` + secret → redeploy → custom domain → email DNS (SPF/DKIM/DMARC for Resend) → verify crons in `vercel.json` (UTC schedules with IST comments). Shiprocket section links to `docs/shiprocket.md`.

### 13.3 Docker (any cloud: Cloud Run, ECS/App Runner, VM)
- `next.config.ts` `output: 'standalone'`.
- Multi-stage `Dockerfile` (node 22-alpine, pnpm, non-root user, `sharp` support), `.dockerignore`.
- `docker-compose.yml`: `app` + `db` (postgres:16) for local/self-hosted with `providers.storage: 'local'` option.
- `docs/deploy-docker.md`: build/run, env, running migrations (`docker compose run app pnpm db:migrate`), cron alternative (Cloud Scheduler / EventBridge hitting cron URLs with Bearer secret).

### 13.4 CI/CD
- `.github/workflows/ci.yml`: existing jobs + e2e.
- `.github/workflows/migrate.yml`: manual (`workflow_dispatch`) or on `main` push → `pnpm db:migrate` with `DIRECT_DATABASE_URL` secret, environment protection for production.
- Document branch strategy: PR → preview deploy (Vercel) using a staging Supabase project.

### 13.5 README rewrite (human quick start, ≤ 5 steps)
```
1. pnpm install
2. cp .env.example .env         # fill Supabase + auth secret (pnpm generate-secret) + Razorpay test keys
3. edit site.config.ts          # name, logo, colors, GST, payments, shipping, features
4. pnpm run setup --demo        # migrate, buckets, admin, demo data
5. pnpm dev                     # http://localhost:3000  · admin at /admin
```
Plus "Deploy" links to docs, feature flag table, provider table (payments/shipping/storage/email with enable steps).

### 13.6 Go-live checklist (`docs/go-live-checklist.md`)
Legal pages published (privacy, terms, shipping, returns, grievance officer) · `legal` + contact info correct in config · GSTIN + seller state code set, GST classes/HSN verified by CA, test invoice reviewed · Razorpay KYC done, live keys + live webhook · test live order (UPI) + refund + credit note · COD limits/fee verified · shipping config (flat or Shiprocket pickup location, webhook) · email domain verified · `robots` allows indexing · sitemap submitted · analytics on · admin password strong + 2nd admin · backups confirmed · error monitoring · uptime check on `/api/health` · remove demo data (`pnpm db:seed --purge-demo`).

## Files

Create: `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `docs/{deploy-vercel,deploy-docker,go-live-checklist}.md`, `.github/workflows/migrate.yml`, `scripts/generate-secret.ts`.
Modify: `scripts/{setup,doctor,seed}.ts`, `next.config.ts`, `README.md`, `.env.example`.

## Acceptance criteria

- [ ] Fresh clone → 5 README steps → working store locally with demo data. *(CI installs, migrates, seeds and tests on an empty Postgres; not tried on a brand-new Supabase project.)*
- [x] `pnpm run setup` re-run is safe and reports "already done" steps.
- [ ] Vercel production deploy works end-to-end (order with Razorpay test mode, webhook, invoice, cron). *(Deferred: not deploying yet.)*
- [ ] `docker compose up` runs the app with local Postgres + local storage. *(Dropped for now: target is Vercel + Supabase.)*
- [ ] Migrations run via GitHub Action with protected environment. *(Deferred: run by hand, guide §9.)*
- [x] Go-live checklist exists and is referenced from README.

## Tests

Doctor unit tests for each check (mocked); Docker build in CI (build only).

## Docs to update

AGENTS.md §2, §3 (final commands), §9 · specs.md §4, §17 · skill `deploy-go-live` (sync with real commands) · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-13-deployment.md.
Read AGENTS.md, specs.md §4, §15, §18, and skill deploy-go-live. Verify the README quick start on a fresh clone at the end.
```

## Implementation notes

- Owner's scope (2026-12-29): no deployment planned; if it happens, Vercel + Supabase. The tasks above are the original plan.
- Delivered: [docs/setup-and-go-live.md](../setup-and-go-live.md) (one guide instead of `deploy-vercel.md` + `go-live-checklist.md`), README quick start, `pnpm generate-secret`, `setup` adds policy page templates without `--demo`, CI `e2e` switches any keyed provider back to a keyless one.
- Not built: Docker/compose, `migrate.yml`, extra `doctor` checks and their tests, `db:seed --purge-demo`.
- Vercel Hobby rejects the sub-daily crons in `vercel.json`; production needs Pro.
