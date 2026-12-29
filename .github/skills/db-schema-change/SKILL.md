---
name: db-schema-change
description: "Change the ShopNest Postgres schema with Drizzle. Use when: adding or altering tables, columns, enums, indexes, relations, sequences, generated columns; writing migrations; updating seed data; fixing RLS warnings from pnpm doctor."
---

# DB Schema Change (Drizzle + Postgres)

Spec: `specs.md` §7 (conventions + all tables). DB is plain Postgres (Supabase-hosted) accessed only via Drizzle — never Supabase JS/PostgREST.

## Steps
1. **Pick the domain file** in `src/db/schema/` (`catalog`, `auth`, `customers`, `cart`, `orders`, `engagement`, `marketing`, `content`, `ops`). New domain → new file + export from `src/db/schema/index.ts`.
2. **Define the table** using helpers from `src/db/columns.ts`:
   ```ts
   export const wishlistItems = pgTable('wishlist_items', {
     id: id(),
     userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
     productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
     createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
   }, (t) => [
     uniqueIndex('wishlist_user_product_uq').on(t.userId, t.productId),
     index('wishlist_product_idx').on(t.productId),
   ]).enableRLS();
   ```
   Rules: snake_case DB names · `.enableRLS()` always · `timestamps` on mutable tables · money = `integer` minor units · index every FK and filter/sort column · FKs to `user.id` are `text` · enums via `pgEnum`.
3. **Relations** — add `relations()` for query API use.
4. **Generate** — `pnpm db:generate`. **Read the generated SQL** in `drizzle/`; for things Drizzle can't express (sequences, generated tsvector, partial indexes if unsupported, check constraints) create a custom migration (`pnpm drizzle-kit generate --custom --name <name>`) and write SQL there.
5. **Apply** — `pnpm db:migrate` (uses `DIRECT_DATABASE_URL`). Never edit a migration that has been applied anywhere; add a new one.
6. **Seed** — update `scripts/seed.ts` idempotently (upsert by natural key: slug, sku, code, email).
7. **Verify** — `pnpm run doctor` (RLS + migrations check), `pnpm typecheck`, related service tests.
8. **Docs** — update the table row in `specs.md` §7.2 (columns must match reality) and `docs/specs/`.

Generated columns need IMMUTABLE expressions (use `public.immutable_array_to_string` for `text[]`). Details: `docs/specs/data-and-adapters.md`.

## Destructive changes (drop/rename column, change type)
Do it in two steps across deploys when data exists: add new → backfill → switch code → drop old in a later migration. Ask the user before dropping data.

## Transactions
Multi-table writes use `db.transaction(async (tx) => …)`; pass `tx` into helpers. Stock/usage counters use conditional updates (`WHERE stock >= qty`) and check affected rows.
