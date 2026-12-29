---
name: add-provider-adapter
description: "Add or change a ShopNest provider adapter for storage, payments, email, or shipping (Supabase, local, GCS, S3, R2, MinIO, Razorpay, COD, Stripe, Resend, SMTP, SES, console, manual shipping, Shiprocket, Delhivery). Use when: integrating a new cloud, payment gateway, courier aggregator or vendor, migrating from Supabase to GCP/AWS, fixing an adapter, or writing adapter contract tests."
---

# Add a Provider Adapter

Spec: `specs.md` §6 (ports & contracts), §4 (env vars). Pattern: **port (interface) → adapter (one file per vendor) → factory (picks by config)**. Business code never changes when adding a vendor.

## Steps
1. **Read the port** in `src/core/ports/<kind>.ts` (`storage`, `payment`, `email`, `shipping`). Do not change it unless every adapter can support the change; if you change it, update all adapters + `specs.md` §6.
2. **Config** — storage/email/shipping: add the id to `providers.<kind>` enum in `src/config/schema.ts`. Payments: add a `payments.<id>: { enabled, label, … }` block (enable/disable lives there). Add provider options (non-secret) under the domain block (e.g. `shipping.shiprocket`).
3. **Env** — add vars to `src/config/env-schema.ts` (and to `requiredByConfig` so they're **required only when this provider is selected**), and to `.env.example` under a commented group. Update `specs.md` §4 table.
4. **Adapter** — create `src/adapters/<kind>/<provider>.ts`. Take plain options; don't import `env` (the factory passes values, so contract tests can construct it):
   ```ts
   import 'server-only';
   import type { StorageProvider } from '@/core/ports/storage';
   export function createGcsStorage(options: GcsOptions): StorageProvider { /* vendor SDK only here */ }
   ```
   - Map vendor errors to `AppError` with clear messages. Vendor HTTP calls use one small internal fetch helper per adapter (auth header, timeout, retry-on-401 for token APIs like Shiprocket; cache tokens in `integration_tokens`).
   - Convert units at the adapter boundary: our paise ↔ vendor rupees, grams ↔ kg, UTC ↔ IST strings. Business code never sees vendor units.
   - Payments: `parseWebhook` MUST verify signatures and throw on invalid; client-flow gateways (Razorpay) also implement `verifyClientPayment`; amounts are paise.
   - Shipping: map vendor statuses to `ShipmentStatus` in a separate `<provider>-status.ts` table; webhook auth via shared token, constant-time compare.
   - Storage: keys are opaque paths; never return/store full URLs in DB; set `publicHost` for `next/image` + CSP.
5. **Factory** — add a `case` in `src/adapters/<kind>/index.ts`. Keep it a plain `switch`.
6. **ESLint** — ensure the vendor package is in the `no-restricted-imports` list (allowed only under `src/adapters/**`).
7. **Contract tests** — run the shared suite `tests/contracts/<kind>.contract.ts` against the new adapter in `<kind>.test.ts`, with `describe.skipIf` on values from `tests/helpers/local-env.ts`.
8. **Doctor** — add a check in `scripts/lib/checks.ts` (configured? reachable?) without printing secrets.
9. **CSP** — if the provider loads browser scripts or images from a new domain, add it to the CSP builder conditioned on the provider being enabled.
10. **Docs** — `specs.md` §4, §6, §17; AGENTS.md changelog; `docs/cloud-migration.md` if it's a cloud move.

## Switching providers in an existing deployment
Storage: run `pnpm tsx scripts/migrate-storage.ts --from <old> --to <new> --dry-run`, then without `--dry-run`, then change `providers.storage` + env and redeploy. DB: plain Postgres move (`pg_dump`/`pg_restore`) + new `DATABASE_URL` — see `docs/cloud-migration.md`.
