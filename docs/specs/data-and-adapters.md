# Data & Adapters (Phase 01)

Drizzle 0.45 + postgres-js on Supabase Postgres · storage and email behind ports · catalog tables and demo data.

## Commands

| Command | Does |
|---------|------|
| `pnpm db:generate` / `pnpm db:migrate` | New migration from schema / apply (uses `DIRECT_DATABASE_URL`) |
| `pnpm db:seed` | Demo catalog (idempotent by slug) |
| `pnpm db:reset [--seed]` | Drop all tables and rebuild. Needs `ALLOW_DB_RESET=true`; refuses in production |
| `pnpm run setup [--demo]` | Migrate → create buckets → (seed) → doctor |
| `pnpm run doctor` | Config, env, DB, migrations, RLS, storage, email, payments, GST |

⚠ Always `pnpm run setup` / `pnpm run doctor`: bare `pnpm setup` and `pnpm doctor` are pnpm's own commands.

Connection strings (Supabase → Connect): `DATABASE_URL` = **Transaction pooler** (6543); `DIRECT_DATABASE_URL` = **Session pooler** (5432). The "Direct connection" string is IPv6-only and fails on many networks.

## Where things are

| Path | Purpose |
|------|---------|
| `src/db/client.ts` | `db`, `sqlClient`, `DB`, `Tx` (server only; `prepare: false`) |
| `src/db/columns.ts` | `id()`, `createdAt()`, `timestamps`, `money()` |
| `src/db/schema/catalog.ts` | Catalog tables, enums, relations, `ProductOption` type |
| `drizzle/` | `0000` search helper function, `0001` catalog. Never edit applied files |
| `src/core/ports/{storage,email}.ts` | Interfaces |
| `src/adapters/storage/` | `supabase.ts`, `local.ts`, `public-host.ts`, `index.ts` → `getStorage()`, `getLocalStorage()` |
| `src/adapters/email/` | `console.ts`, `resend.ts`, `index.ts` → `getEmail()` |
| `src/emails/` | `components/{EmailLayout,EmailButton}`, `TestEmail` |
| `src/lib/storage-keys.ts`, `images.ts` | Key builders; upload validation + WebP |
| `src/app/api/health` | `{status, db, storage, email}` booleans, 503 when degraded |
| `src/app/api/files/[...key]` | Serves local storage (404 in production) |
| `scripts/` | CLI entry points; logic in `scripts/lib/` (`checks.ts`, `seed.ts`, `migrate.ts`) |
| `tests/contracts/` | Port behaviour suites + runs for each adapter |

## How to

**Store an upload**

```ts
const image = await processImageUpload(file);           // validates, converts to WebP
const key = productImageKey(productId, image.extension);
await getStorage().upload({ key, ...image, visibility: 'public', cacheControl: '31536000' });
// save `key` in the DB; render with getStorage().getPublicUrl(key)
```

**Send an email** → `getEmail().send({ to, subject, react: <MyTemplate /> })`, wrapped in `EmailLayout`.

**Add an adapter** → factory function taking plain options (no `env` import inside the adapter) → `case` in `index.ts` reading `env` → add it to the contract test. Vendor SDKs only here.

**Add a table** → skill `db-schema-change`; then `pnpm db:generate`, `pnpm db:migrate`, `pnpm run doctor`.

**Run a script** → `tsx --tsconfig tsconfig.scripts.json scripts/x.ts` with `import './lib/load-env';` first. That tsconfig stubs `server-only`.

## Gotchas

- `array_to_string` is only STABLE, so the generated `products.search_vector` uses `public.immutable_array_to_string` (migration 0000).
- Search: `search_vector @@ websearch_to_tsquery('simple', q)`. Variant filtering: `option_values @> '{"Color":"Navy"}'` (GIN indexed).
- `DROP SCHEMA public` would break Supabase role grants; `db:reset` drops tables, enums, sequences and our function only. Uploaded files are not deleted.
- Env is validated at server start, not during `next build` (`src/config/env.ts`).
- `src/config/schema.ts` uses relative imports: `next.config.ts` loads it and can't resolve `@/`.
- Relative local URLs (`/api/files/...`) work in the browser but not inside emails.
- Email SVG logos are replaced by the store name (Gmail/Outlook don't render SVG).
- Contract tests hit real Supabase/Resend only when `.env` has their keys; they write under `contract-tests/` and clean up.
- `products.category_id` is required; deleting a category with products is blocked.
