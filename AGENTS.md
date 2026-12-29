# AGENTS.md — ShopNest

> **AI entry point. Read this file first, then only what your task needs.**
> - Full spec (architecture, data model, contracts): [specs.md](specs.md) — sections numbered `§N`.
> - Phase plans + status: [docs/phases/README.md](docs/phases/README.md).
> - How-to workflows: skills in [.github/skills/](.github/skills/).
> Keep this file short (< 200 lines). Details belong in `specs.md`.

## 1. Project

ShopNest — modular, white-label e-commerce app. Next.js (App Router) + React + TypeScript, Postgres on Supabase via Drizzle, Better Auth, pluggable adapters for storage / payments / email. One config file (`site.config.ts`) rebrands the whole site. Optional features toggle via `config.features`.

## 2. Current Status

| Item | Value |
|------|-------|
| Current phase | **Design complete — Phase 00 not started** |
| Last completed phase | — |
| Next action | Implement [Phase 00](docs/phases/phase-00-foundation.md) using skill `implement-phase` |

(Full status table: [docs/phases/README.md](docs/phases/README.md))

## 3. Commands

> Commands become available as phases complete. Update this table when adding scripts.

| Command | Purpose | Available from |
|---------|---------|----------------|
| `pnpm dev` | Dev server | P00 |
| `pnpm build` / `pnpm start` | Production build / run | P00 |
| `pnpm lint` / `pnpm typecheck` / `pnpm format` | Quality | P00 |
| `pnpm test` / `pnpm test:e2e` | Vitest / Playwright | P00 / P11 |
| `pnpm db:generate` | Generate SQL migration from schema changes | P01 |
| `pnpm db:migrate` | Apply migrations (uses `DIRECT_DATABASE_URL`) | P01 |
| `pnpm db:studio` | Drizzle Studio | P01 |
| `pnpm db:seed` | Demo data | P01 (extended per phase) |
| `pnpm setup` | Idempotent: doctor → migrate → buckets → admin user (`--demo` seeds) | P01 (final P12) |
| `pnpm doctor` | Validate config, env, DB, storage, email, RLS | P01 (final P12) |
| `pnpm create-admin` | Create/promote admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD` | P02 |

## 4. Directory Map (short)

| Path | What lives there |
|------|------------------|
| `site.config.ts` | ★ Branding, store settings, feature flags, provider selection |
| `src/config/` | Config schema/loader, env validation, feature helpers, fonts |
| `src/core/ports/` | Interfaces: `StorageProvider`, `PaymentProvider`, `EmailProvider` |
| `src/adapters/<kind>/` | Vendor implementations + `index.ts` factory |
| `src/db/schema/` | Drizzle tables (one file per domain) |
| `src/modules/<name>/` | `module.ts` manifest, `service.ts`, `actions.ts`, `schemas.ts`, `components/` |
| `src/modules/registry.ts` | All module manifests → navigation |
| `src/app/(shop)`, `(auth)`, `account`, `admin`, `api` | Routes (see specs §8) |
| `src/components/{ui,layout,shared}` | shadcn primitives, layout, shared components |
| `src/emails/` | React Email templates |
| `src/lib/` | `action.ts` (defineAction), `auth.ts`, `money.ts`, `cache-tags.ts`, utils |
| `scripts/` | setup, doctor, seed, create-admin, migrate-storage |
| `docs/phases/` | Phase plans and status |

## 5. Golden Rules (MUST)

1. **No hardcoded branding/settings.** Name, logo, colors, currency, locale, contact → `import { config } from '@/config'`.
2. **Vendor SDKs only in `src/adapters/**`.** Business code uses `getStorage()`, `getPayment(id)`, `getEmail()`.
3. **Mutations only via `defineAction`** in `src/modules/<m>/actions.ts` (validation + auth + feature check). Default auth is `'user'`; public actions must say `auth: 'public'`.
4. **Reads via `service.ts`** (`import 'server-only'`). Pages/components never import `db` directly.
5. **Money = integer minor units.** Format only with `formatMoney()` from `src/lib/money.ts`.
6. **Store storage keys, never URLs.** Build URLs with `getStorage().getPublicUrl(key)`.
7. **Every new table:** `.enableRLS()`, timestamps, indexes on FKs. Never edit applied migrations.
8. **Optional features:** gate routes (`requireFeature`), UI (`<FeatureGate>`/`isEnabled`), actions (`feature:` option), nav (module manifest). Core code calls optional modules only behind `isEnabled()`.
9. **Server recomputes prices/totals.** Never trust client-sent amounts.
10. **Secrets** only via `src/config/env.ts`; never in `site.config.ts`, never to client.
11. **Keep it simple.** No new abstractions/dependencies unless the phase file or spec asks for it; record deviations in specs §17.

## 6. Where to Find Things

| I need to… | Go to |
|------------|-------|
| Change name/logo/colors/currency/flags | `site.config.ts` · skill `site-config` |
| Add a config key | `src/config/schema.ts` · skill `site-config` · specs §3 |
| Add an env var | `src/config/env.ts` + `.env.example` · specs §4 |
| Add/toggle an optional feature | skill `add-feature-module` · specs §5 |
| Add a storage/payment/email provider (GCP, AWS…) | skill `add-provider-adapter` · specs §6 |
| Change the DB schema | skill `db-schema-change` · specs §7 |
| Add an admin list/form page | skill `admin-crud` · specs §13 |
| Find a route | specs §8 |
| Write a server action | specs §9 · `src/lib/action.ts` |
| Auth/roles | specs §10 · `src/modules/auth/session.ts` |
| Totals/tax/shipping math | specs §11 · `src/modules/checkout/pricing.ts` |
| Order statuses | specs §12 · `src/modules/orders/state.ts` |
| Cache tags | specs §14 · `src/lib/cache-tags.ts` |
| Deploy / go live | skill `deploy-go-live` · Phase 12 |
| Implement the next phase | skill `implement-phase` |

## 7. Skills (`.github/skills/`)

| Skill | Use when |
|-------|----------|
| `implement-phase` | Starting/continuing any phase from `docs/phases/` |
| `site-config` | Rebranding or adding config keys |
| `add-feature-module` | Creating a new toggleable feature module |
| `add-provider-adapter` | Adding storage/payment/email vendor (GCS, S3, Razorpay, SMTP…) |
| `db-schema-change` | Adding/changing tables, columns, indexes, seeds |
| `admin-crud` | Building admin list/create/edit pages |
| `deploy-go-live` | Setup, deployment, going live, cloud migration |

## 8. Doc Update Protocol (after every task)

1. Phase file: tick acceptance criteria; add **Implementation notes** (deviations, gotchas) at the bottom.
2. `docs/phases/README.md`: update status row.
3. This file: §2 status, §3 commands (if new scripts), §4/§6 (if new locations), §9 changelog (1 line).
4. `specs.md`: update affected sections; add a §17 decision row for any deviation or new decision.
5. Keep entries terse — tables and bullets, no prose.

## 9. Changelog (latest first, keep last 15)

| Date | Phase | Change |
|------|-------|--------|
| 2026-12-29 | Design | Created specs.md, AGENTS.md, phase plans 00–13, skills |
