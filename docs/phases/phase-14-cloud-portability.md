# Phase 14 — Extra Adapters & Cloud Portability

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| not-started | 13 (any adapter can be done earlier, after 06) | `implement-phase`, `add-provider-adapter`, `deploy-go-live` | §4, §6 |

## Goal

Prove the portability promise: add GCS and S3-compatible storage adapters, Stripe (international cards), SMTP email, a storage migration script, and a documented DB move from Supabase to Cloud SQL / RDS — all without touching business code.

## Scope

**In:** `gcs`, `s3`, `stripe`, `smtp` adapters + contract tests; `scripts/migrate-storage.ts`; `docs/cloud-migration.md`.
**Out:** non-Postgres databases.

## Tasks

### 14.1 Storage: Google Cloud Storage (`providers.storage: 'gcs'`)
- `src/adapters/storage/gcs.ts` with `@google-cloud/storage`; public bucket uses uniform access + `allUsers:objectViewer`; `getPublicUrl` → `https://storage.googleapis.com/<bucket>/<key>`; signed URLs v4; `ensureBuckets` creates if permitted else verifies; `publicHost = 'storage.googleapis.com'`. Prefer region `asia-south1` (Mumbai).

### 14.2 Storage: S3-compatible (`providers.storage: 's3'`)
- `src/adapters/storage/s3.ts` with `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`; supports AWS S3 (`ap-south-1`), Cloudflare R2, MinIO via `S3_ENDPOINT`; `getPublicUrl` from `S3_PUBLIC_URL` (CloudFront/R2 public domain) + key; `publicHost` derived from it.

### 14.3 Payments: Stripe (`payments.stripe.enabled`)
- `src/adapters/payment/stripe.ts`: `createPayment` → Stripe Checkout Session (`kind: 'redirect'`; line items whose sum equals our `total`; `client_reference_id = orderId`; `expires_at` aligned to order TTL, min 30 min); `parseWebhook` verifies `stripe-signature` and maps `checkout.session.completed` → succeeded, `checkout.session.expired` → expired, `checkout.session.async_payment_failed` → failed, `charge.refunded` → refund.succeeded; `refund` via Refunds API.
- Checkout already handles `kind: 'redirect'` generically (verify); add Stripe cancel URL handling to `/checkout/cancel`. Update CSP when enabled. Note Indian regulatory limits on Stripe India accounts in docs.

### 14.4 Email: SMTP (`providers.email: 'smtp'`)
- `src/adapters/email/smtp.ts` with `nodemailer` (render React Email to HTML + text). Works with Amazon SES SMTP, Zoho Mail, SendGrid SMTP, Google Workspace, etc.

### 14.5 Contract tests
- Run storage/payment/email contract suites against each new adapter (skipped when env missing). Document how to run them locally.

### 14.6 Storage migration script
- `scripts/migrate-storage.ts --from supabase --to gcs [--dry-run] [--visibility public|private|all]`: instantiate both adapters explicitly (not via config), iterate `from.list('')`, copy objects that don't `exist` on target, report counts. No DB changes needed (keys only).

### 14.7 Cloud migration guide (`docs/cloud-migration.md`)
- **DB:** `pg_dump --no-owner --no-acl` from Supabase direct URL → `pg_restore` into Cloud SQL / RDS / Neon → update `DATABASE_URL` / `DIRECT_DATABASE_URL` (pooler notes: Cloud SQL Auth Proxy or PgBouncer; set `prepare` appropriately) → `pnpm run doctor`. RLS flags carry over harmlessly.
- **Storage:** run `migrate-storage`, switch `providers.storage`, update env, redeploy (remotePatterns/CSP derive automatically).
- **Hosting:** Docker image → Cloud Run / App Runner / ECS; crons via Cloud Scheduler / EventBridge.
- **Rollback plan** and downtime-minimizing order of steps.

## Files

Create: `src/adapters/storage/{gcs,s3}.ts`, `src/adapters/payment/stripe.ts`, `src/adapters/email/smtp.ts`, `scripts/migrate-storage.ts`, `docs/cloud-migration.md`.
Modify: adapter factories, `src/config/schema.ts` (enum values already present — verify), `src/config/env.ts`, `.env.example`, CSP builder, `/checkout/cancel`, `scripts/doctor.ts`.

## Acceptance criteria

- [ ] Switching `providers.storage` among `supabase | gcs | s3 | local` needs only config + env changes; images render (remotePatterns/CSP auto).
- [ ] `migrate-storage --dry-run` reports counts; real run copies everything; site works after switching.
- [ ] Stripe test-mode order completes via redirect + webhook (idempotent) when `payments.stripe.enabled = true`; hidden when false.
- [ ] SMTP adapter sends all templates.
- [ ] All contract tests pass for adapters with credentials.
- [ ] ESLint still enforces vendor SDKs only in `src/adapters/`.
- [ ] `git diff` of business code (`src/modules`, `src/app`) for storage switch = none.

## Tests

Contract suites per adapter; Stripe webhook signature unit tests; migrate-storage with local→local (two dirs).

## Docs to update

AGENTS.md §2, §6, §9 · specs.md §4, §6, §17 · skill `add-provider-adapter` (add real examples) · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-14-cloud-portability.md.
Read AGENTS.md, specs.md §4, §6, and skill add-provider-adapter. Implement one adapter at a time, each with contract tests passing before moving on.
```

## Implementation notes

_(implementer fills in)_
