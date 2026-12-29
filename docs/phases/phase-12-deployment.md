# Phase 12 — Setup Automation, Deployment & Go-Live

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| not-started | 11 | `implement-phase`, `deploy-go-live` | §4, §15 |

## Goal

Make "clone → configure → live" simple and repeatable: finalized `pnpm setup`/`pnpm doctor`, Vercel + Supabase production guide, Docker image for any cloud, CI/CD for migrations, and a go-live checklist.

## Scope

**In:** setup/doctor polish, `.env.example` final, Vercel deploy, Docker + compose, migration workflow, README quick start, go-live checklist, backup notes.
**Out:** GCS/S3 adapters (P13).

## Tasks

### 12.1 Setup & doctor (final)
- `pnpm setup` (idempotent): 1) load `.env.local`, 2) `doctor --pre` (config + env), 3) migrate, 4) `ensureBuckets()`, 5) create admin, 6) `--demo` seed, 7) final `doctor` summary. Clear colored output with next steps.
- `pnpm doctor`: config valid, env per provider, DB reachable, migrations up to date, RLS on all tables, buckets exist & public bucket readable, email provider send test (`--send-test-email to@x`), payment providers configured (Stripe key mode test/live shown), `NEXT_PUBLIC_SITE_URL` https in production, `CRON_SECRET` set.
- `pnpm generate-secret` helper prints a random `BETTER_AUTH_SECRET` / `CRON_SECRET`.

### 12.2 Vercel + Supabase (default path)
- `docs/deploy-vercel.md`: create Supabase prod project (region near users, enable PITR/backups if plan allows) → run `pnpm setup` locally against prod env (or CI job) → import repo in Vercel → set env vars (table) → deploy → set Stripe webhook endpoint `https://domain/api/webhooks/stripe` with events list → set `STRIPE_WEBHOOK_SECRET` → redeploy → add custom domain → configure email DNS (SPF/DKIM/DMARC for Resend) → verify crons in `vercel.json`.

### 12.3 Docker (any cloud: Cloud Run, ECS/App Runner, VM)
- `next.config.ts` `output: 'standalone'`.
- Multi-stage `Dockerfile` (node 22-alpine, pnpm, non-root user, `sharp` support), `.dockerignore`.
- `docker-compose.yml`: `app` + `db` (postgres:16) for local/self-hosted with `providers.storage: 'local'` option.
- `docs/deploy-docker.md`: build/run, env, running migrations (`docker compose run app pnpm db:migrate`), cron alternative (Cloud Scheduler / EventBridge hitting cron URLs with Bearer secret).

### 12.4 CI/CD
- `.github/workflows/ci.yml`: existing jobs + e2e.
- `.github/workflows/migrate.yml`: manual (`workflow_dispatch`) or on `main` push → `pnpm db:migrate` with `DIRECT_DATABASE_URL` secret, environment protection for production.
- Document branch strategy: PR → preview deploy (Vercel) using a staging Supabase project.

### 12.5 README rewrite (human quick start, ≤ 5 steps)
```
1. pnpm install
2. cp .env.example .env.local   # fill Supabase + auth secret (pnpm generate-secret)
3. edit site.config.ts          # name, logo, colors, currency, features, providers
4. pnpm setup --demo            # migrate, buckets, admin, demo data
5. pnpm dev                     # http://localhost:3000  · admin at /admin
```
Plus "Deploy" links to docs, feature flag table, provider table.

### 12.6 Go-live checklist (`docs/go-live-checklist.md`)
Legal pages published · contact info correct in config · Stripe live keys + live webhook · test live order + refund · COD rules · shipping/tax config verified · email domain verified · `robots` allows indexing · sitemap submitted · analytics on · admin password strong + 2nd admin · backups confirmed · error monitoring · uptime check on `/api/health` · remove demo data (`pnpm db:seed --purge-demo`).

## Files

Create: `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `docs/{deploy-vercel,deploy-docker,go-live-checklist}.md`, `.github/workflows/migrate.yml`, `scripts/generate-secret.ts`.
Modify: `scripts/{setup,doctor,seed}.ts`, `next.config.ts`, `README.md`, `.env.example`.

## Acceptance criteria

- [ ] Fresh clone → 5 README steps → working store locally with demo data.
- [ ] `pnpm setup` re-run is safe and reports "already done" steps.
- [ ] Vercel production deploy works end-to-end (order with Stripe test mode, webhook, cron).
- [ ] `docker compose up` runs the app with local Postgres + local storage.
- [ ] Migrations run via GitHub Action with protected environment.
- [ ] Go-live checklist exists and is referenced from README.

## Tests

Doctor unit tests for each check (mocked); Docker build in CI (build only).

## Docs to update

AGENTS.md §2, §3 (final commands), §9 · specs.md §4, §17 · skill `deploy-go-live` (sync with real commands) · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-12-deployment.md.
Read AGENTS.md, specs.md §4, §15, and skill deploy-go-live. Verify the README quick start on a fresh clone at the end.
```

## Implementation notes

_(implementer fills in)_
