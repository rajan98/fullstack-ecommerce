# Phase 01 — Database & Provider Adapters

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| done | 00 | `implement-phase`, `db-schema-change`, `add-provider-adapter`, `shared-code` | §4, §6, §7.1, §7.2 (Catalog), §19 |

> What was built and how to extend it: [../specs/data-and-adapters.md](../specs/data-and-adapters.md)

## Goal

Connect to Supabase Postgres through Drizzle (portable Postgres), create the catalog schema, and build the ports & adapters layer for **storage** (Supabase + local) and **email** (Resend + console), plus the first versions of `pnpm setup`, `pnpm doctor`, `pnpm db:seed`, and `/api/health`.

## Scope

**In:** Drizzle setup, migrations workflow, catalog tables, storage & email ports/adapters/factories, contract tests, setup/doctor/seed scripts, health route.
**Out:** auth tables (P02), payment port (P06), shipping port (P04), GCS/S3/SMTP adapters (P14).

## Tasks

### 01.1 Supabase project & credentials
- The user provides a **fresh, disposable dev** Supabase project in `.env` (DB + storage). Confirm `.env` is gitignored before anything else; never print secret values in logs/output.
- Expected: **transaction pooler** URL (port 6543) → `DATABASE_URL`, **direct/session** URL (5432) → `DIRECT_DATABASE_URL`; project URL → `SUPABASE_URL`; secret/service-role key → `SUPABASE_SECRET_KEY`. If any is missing, list exactly which and stop that task.
- Do **not** use the Supabase anon key anywhere.
- Because the DB is disposable, experiments are fine — but always via migrations/seed scripts so results are reproducible.

### 01.2 Drizzle
- Install `drizzle-orm`, `postgres`, dev `drizzle-kit`, `tsx`, `dotenv`.
- `drizzle.config.ts`: schema `./src/db/schema/index.ts`, out `./drizzle`, dialect `postgresql`, url `DIRECT_DATABASE_URL`.
- `src/db/client.ts`: `import 'server-only'`; `postgres(env.DATABASE_URL, { prepare: false, max: 10 })`; singleton on `globalThis` in dev; `export const db = drizzle(client, { schema })`; export `type DB` and `type Tx`.
- `src/db/columns.ts`: `id()`, `timestamps`, `money(name)` helpers.
- Scripts: `db:generate`, `db:migrate`, `db:studio`, `db:seed`, `db:reset` (`scripts/db-reset.ts`: refuses unless `ALLOW_DB_RESET=true` and `NODE_ENV !== 'production'`; drops & recreates `public` schema + drizzle migrations table, re-runs migrations, optional `--seed`).

### 01.3 Catalog schema (`src/db/schema/catalog.ts`)
- Tables per specs §7.2 Catalog: `categories`, `products` (incl. fashion columns: `product_type`, `gender`, `attributes`, `tax_class`, `hsn_code`, `size_chart_id`, `country_of_origin`), `product_variants`, `product_images` (with `color`), `size_charts`, `inventory_movements` + enums `product_status`, `gender`, `size_chart_unit`, `inventory_reason`.
- `products.search_vector`: generated column `setweight(to_tsvector('simple', coalesce(name,'')),'A') || setweight(to_tsvector('simple', coalesce(brand,'') || ' ' || array_to_string(tags,' ')),'B') || setweight(to_tsvector('simple', coalesce(short_description,'') || ' ' || coalesce(description,'')),'C')` + GIN index (use custom SQL in migration if Drizzle lacks support; document it).
- GIN index on `product_variants.option_values`; indexes on FKs, `products.status`, `products.gender`, `products.product_type`, `products.is_featured`, `products.created_at`, `product_images(product_id, color)`.
- `.enableRLS()` on every table. Relations defined with `relations()`.
- `pnpm db:generate && pnpm db:migrate`.

### 01.4 Storage port & adapters
- `src/core/ports/storage.ts` exactly per specs §6.1.
- `src/adapters/storage/supabase.ts` (uses `@supabase/supabase-js` with secret key, `auth: { persistSession: false }`); `ensureBuckets()` creates `STORAGE_PUBLIC_BUCKET` (public) and `STORAGE_PRIVATE_BUCKET` (private) if missing; `publicHost` = host of `SUPABASE_URL`.
- `src/adapters/storage/local.ts` — writes to `LOCAL_STORAGE_DIR`; public URLs served by `src/app/api/files/[...key]/route.ts` (dev only; 404 in production); `publicHost = null`.
- `src/adapters/storage/index.ts`: `getStorage()` memoized switch on `config.providers.storage`; throws clear error for unimplemented ids.
- `src/lib/storage-keys.ts`: `productImageKey(productId, ext)`, `categoryImageKey(id, ext)`, `bannerImageKey(id, ext)`, `sizeChartImageKey(id, ext)`, `returnImageKey(returnId, ext)` → random UUID filenames.
- `src/lib/images.ts`: `processImageUpload(file: File)` → validate MIME allow-list + 5 MB + `sharp` metadata check → resize max 2000px → WebP buffer.
- `next.config.ts`: `images.remotePatterns` from `getStorage().publicHost` (read via a tiny non-server-only helper that derives host from env + config).

### 01.5 Email port & adapters
- `src/core/ports/email.ts` per specs §6.3. Install `react-email`/`@react-email/components`.
- `src/adapters/email/resend.ts`, `src/adapters/email/console.ts` (logs subject/to + renders HTML to `.emails/` folder in dev), `index.ts` → `getEmail()`.
- `src/emails/components/EmailLayout.tsx` — branded (logo, name, colors, footer contact from config).
- `src/emails/TestEmail.tsx` used by doctor.

### 01.6 Contract tests
- `tests/contracts/storage.contract.ts` (upload → exists → public URL → signed URL → list → delete) and `tests/contracts/email.contract.ts`.
- Run against `local` and `console` always; run `supabase`/`resend` when env vars present (`describe.skipIf`).

### 01.7 Scripts & health
- `scripts/doctor.ts`: validate config, env, DB connectivity (`select 1`), migrations applied, **every public table has RLS enabled** (`pg_class.relrowsecurity`), storage `ensureBuckets` dry-check, email provider configured. Prints ✓/✗ table; exit 1 on failure.
- `scripts/setup.ts`: doctor (non-fatal for DB-empty) → `db:migrate` → `ensureBuckets()` → (P02 adds admin) → `--demo` runs seed. Idempotent.
- `scripts/seed.ts` (fashion demo, INR, idempotent by slug/SKU):
  - Categories: Men (T-Shirts, Shirts, Jeans), Women (Kurtas, Tops, Dresses), Kids (T-Shirts), Footwear (Sneakers, Formal Shoes, Sandals), Accessories (Bags, Belts).
  - Size charts: Men tops (in), Women tops (in), Jeans (waist), Footwear (UK/IN/EU/cm).
  - ~30 products with `Color × Size` variants (sizes from `config.catalog.productTypes`), MRP (`compare_at_price`) + selling price (e.g. MRP ₹1,499 / price ₹899), attributes, gender, HSN, a couple above ₹2,500 to exercise the 18% GST slab, a few out-of-stock sizes.
  - Images: **generate placeholders with `sharp`** (solid swatch color + product name text, 1200×1500) — no third-party photos (copyright). Upload via `getStorage()`; tag by color.
- `src/app/api/health/route.ts`: `{ status, db, storage, email }` booleans only, no secrets.

## Files

Create: `drizzle.config.ts`, `src/db/{client,columns}.ts`, `src/db/schema/{index,catalog}.ts`, `src/core/ports/{storage,email}.ts`, `src/adapters/storage/{index,supabase,local}.ts`, `src/adapters/email/{index,resend,console}.ts`, `src/app/api/files/[...key]/route.ts`, `src/app/api/health/route.ts`, `src/lib/{storage-keys,images}.ts`, `src/emails/components/{EmailLayout,EmailButton}.tsx`, `src/emails/TestEmail.tsx`, `scripts/{doctor,setup,seed,db-reset}.ts`, `tests/contracts/*`, `tests/helpers/db.ts`, `drizzle/*` (generated).
Modify: `package.json`, `next.config.ts`, `src/config/env.ts`, `.env.example`, `README.md` (Supabase setup steps).

## Acceptance criteria

- [x] `pnpm db:migrate` creates catalog tables on the user's Supabase project; all have RLS enabled.
- [x] `pnpm db:reset --seed` rebuilds the dev DB from scratch (and refuses without `ALLOW_DB_RESET=true`).
- [x] `pnpm run doctor` prints all ✓ with valid env (console email and empty GSTIN show as warnings); fails with a clear ✗ when a var is missing.
- [x] `pnpm run setup --demo` on the empty project creates buckets and seeds fashion products with placeholder images (re-running is safe).
- [x] Switching `providers.storage` to `local` works with no other code changes.
- [x] Switching `providers.email` to `console` works with no other code changes.
- [x] Storage + email contract tests pass for local/console.
- [x] No vendor SDK import outside `src/adapters/` (ESLint passes).
- [x] `/api/health` returns 200 with booleans.

## Tests

Contract suites; `src/lib/images.test.ts` (rejects non-images/oversize); `src/lib/storage-keys.test.ts`; schema smoke test inserting product+variant in a test DB (optional if no `TEST_DATABASE_URL`).

## Docs to update

AGENTS.md §2, §3 (db/setup/doctor commands), §9 · specs.md §6/§7 if anything changed, §17 for decisions (e.g. search vector via custom SQL) · README Supabase setup · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-01-data-and-adapters.md.
Read AGENTS.md, specs.md §4, §6, §7.1, §7.2 (Catalog). Use skills db-schema-change and add-provider-adapter for the patterns.
```

## Implementation notes

Deviations (specs §17 D29–D36):
- `pnpm setup`/`doctor` are pnpm built-ins → use `pnpm run setup` / `pnpm run doctor`.
- `products.search_vector` needs `immutable_array_to_string` (migration 0000).
- `ensureBuckets({ dryRun })` returns `{ missing }`; adapters take options instead of importing `env`.
- `db:reset` drops objects, not the `public` schema. Env loaded with `process.loadEnvFile`.
- `react-email` only; adapters render HTML + text themselves.
- Env not validated during `next build`.
- Razorpay disabled and email `console` (owner has no keys yet).

Verified against the dev Supabase project: migrate, reset, seed (30 products, 261 variants, 59 images), doctor, health, storage contract. Resend contract skipped (no key).

Follow-ups: admin user step in `setup` (P02); uploaded files are not removed by `db:reset`.
