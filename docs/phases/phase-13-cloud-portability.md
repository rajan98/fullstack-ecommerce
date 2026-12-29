# Phase 13 — Extra Adapters & Cloud Portability

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| not-started | 12 (Razorpay part can start after 06) | `implement-phase`, `add-provider-adapter`, `deploy-go-live` | §4, §6 |

## Goal

Prove the portability promise: add GCS and S3-compatible storage adapters, Razorpay payments, SMTP email, a storage migration script, and a documented DB move from Supabase to Cloud SQL / RDS — all without touching business code.

## Scope

**In:** `gcs`, `s3`, `razorpay`, `smtp` adapters + contract tests; `scripts/migrate-storage.ts`; `docs/cloud-migration.md`.
**Out:** non-Postgres databases.

## Tasks

### 13.1 Storage: Google Cloud Storage (`providers.storage: 'gcs'`)
- `src/adapters/storage/gcs.ts` with `@google-cloud/storage`; public bucket uses uniform access + `allUsers:objectViewer`; `getPublicUrl` → `https://storage.googleapis.com/<bucket>/<key>`; signed URLs v4; `ensureBuckets` creates if permitted else verifies; `publicHost = 'storage.googleapis.com'`.

### 13.2 Storage: S3-compatible (`providers.storage: 's3'`)
- `src/adapters/storage/s3.ts` with `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`; supports AWS S3, Cloudflare R2, MinIO via `S3_ENDPOINT`; `getPublicUrl` from `S3_PUBLIC_URL` (CloudFront/R2 public domain) + key; `publicHost` derived from it.

### 13.3 Payments: Razorpay (`providers.payments` includes `'razorpay'`)
- `src/adapters/payment/razorpay.ts`: `createPayment` → create Razorpay Order (amount in paise) → `{ kind: 'client', clientPayload: { keyId, orderId, amount, currency, name: config.site.name, prefill } }`.
- Checkout client: if result `kind === 'client'` and provider `razorpay`, load Checkout.js and open; on success post `{razorpay_payment_id, razorpay_order_id, razorpay_signature}` to a `verifyRazorpayPayment` action → HMAC verify → mark paid (idempotent with webhook).
- `parseWebhook`: verify `X-Razorpay-Signature` with `RAZORPAY_WEBHOOK_SECRET`; map `payment.captured`/`order.paid` → succeeded, `payment.failed` → failed, `refund.processed` → refund.succeeded. `refund` via Refunds API.
- Update CSP for Razorpay domains when enabled.

### 13.4 Email: SMTP (`providers.email: 'smtp'`)
- `src/adapters/email/smtp.ts` with `nodemailer` (render React Email to HTML + text). Works with SES SMTP, SendGrid SMTP, Gmail Workspace, etc.

### 13.5 Contract tests
- Run storage/payment/email contract suites against each new adapter (skipped when env missing). Document how to run them locally.

### 13.6 Storage migration script
- `scripts/migrate-storage.ts --from supabase --to gcs [--dry-run] [--visibility public|private|all]`: instantiate both adapters explicitly (not via config), iterate `from.list('')`, copy objects that don't `exist` on target, report counts. No DB changes needed (keys only).

### 13.7 Cloud migration guide (`docs/cloud-migration.md`)
- **DB:** `pg_dump --no-owner --no-acl` from Supabase direct URL → `pg_restore` into Cloud SQL / RDS / Neon → update `DATABASE_URL` / `DIRECT_DATABASE_URL` (pooler notes: Cloud SQL Auth Proxy or PgBouncer; set `prepare` appropriately) → `pnpm doctor`. RLS flags carry over harmlessly.
- **Storage:** run `migrate-storage`, switch `providers.storage`, update env, redeploy (remotePatterns/CSP derive automatically).
- **Hosting:** Docker image → Cloud Run / App Runner / ECS; crons via Cloud Scheduler / EventBridge.
- **Rollback plan** and downtime-minimizing order of steps.

## Files

Create: `src/adapters/storage/{gcs,s3}.ts`, `src/adapters/payment/razorpay.ts`, `src/adapters/email/smtp.ts`, `src/modules/checkout/components/RazorpayHandler.tsx`, `scripts/migrate-storage.ts`, `docs/cloud-migration.md`.
Modify: adapter factories, `src/config/schema.ts` (enum values already present — verify), `src/config/env.ts`, `.env.example`, CSP builder, checkout client, `scripts/doctor.ts`.

## Acceptance criteria

- [ ] Switching `providers.storage` among `supabase | gcs | s3 | local` needs only config + env changes; images render (remotePatterns/CSP auto).
- [ ] `migrate-storage --dry-run` reports counts; real run copies everything; site works after switching.
- [ ] Razorpay test-mode order completes via client flow and via webhook (idempotent).
- [ ] SMTP adapter sends all templates.
- [ ] All contract tests pass for adapters with credentials.
- [ ] ESLint still enforces vendor SDKs only in `src/adapters/`.
- [ ] `git diff` of business code (`src/modules`, `src/app`) for storage switch = none.

## Tests

Contract suites per adapter; Razorpay signature verification unit tests (known vectors); migrate-storage with local→local (two dirs).

## Docs to update

AGENTS.md §2, §6, §9 · specs.md §4, §6, §17 · skill `add-provider-adapter` (add real examples) · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-13-cloud-portability.md.
Read AGENTS.md, specs.md §4, §6, and skill add-provider-adapter. Implement one adapter at a time, each with contract tests passing before moving on.
```

## Implementation notes

_(implementer fills in)_
