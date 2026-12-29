# Phase 10 — Admin Dashboard, Reports & Audit

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| not-started | 07 | `implement-phase`, `admin-crud`, `db-schema-change` | §7.2 (Ops), §8 (Admin) |

## Goal

Give operators insight and control: KPI dashboard, sales reports with CSV export, product CSV import/export, audit log of admin actions, read-only settings/health page, and optional analytics script injection.

## Scope

**In:** dashboard, reports, CSV import/export, `audit_logs`, settings page, `analytics` module.
**Out:** editing config from UI (by design — config is a file), BI integrations.

## Tasks

### 10.1 Dashboard `/admin`
- `src/modules/admin/reports.service.ts`: `getKpis(range)` → revenue (paid orders, minus refunds), orders count, AOV, new customers, vs previous period %; `getRevenueSeries(range, bucket)`; `getOrdersByStatus()`; `getTopProducts(range, limit)`; `getLowStock(limit)`; `getRecentOrders(limit)`.
- UI: range picker (Today, 7d, 30d, 90d, custom), `KpiCard`s, revenue line chart, orders-by-status donut, top products table, low-stock list, recent orders. Recharts in client components; data from server.
- Dashboard is visible to staff and admin (record in specs §17 if you restrict revenue widgets to admin).

### 10.2 Reports `/admin/reports`
- Sales by day, by product, by category, by payment provider for a date range; CSV export per report (route handler, role-checked, streamed).
- Swap `getBestSellers` (P04) to real sales data.

### 10.3 Product CSV import/export
- Export all products+variants (one row per variant; columns documented in `docs/csv-format.md`).
- Import: upload CSV → parse (`papaparse`) → validate rows with Zod → preview table with per-row errors → confirm → upsert by SKU/slug in a transaction. Images by URL optional (downloaded → storage adapter) — can be deferred; note in implementation notes.

### 10.4 Audit log
- Schema `src/db/schema/ops.ts`: `audit_logs`.
- `src/modules/admin/audit.ts`: `audit(ctx, { action, entityType, entityId, changes })`. Extend `defineAction` with option `audit: { action, entityType }` that writes a log after success using the handler result (`entityId`) — then add it to all admin actions (catalog, orders, customers, coupons, reviews, banners, pages).
- `/admin/audit-log` (admin): DataTable filter by actor, entity, action, date.

### 10.5 Settings `/admin/settings` (admin, read-only)
- Show current `site.config.ts` values (branding preview, commerce, features on/off, providers) and provider health (DB, storage, email, each payment provider: configured ✓/✗ — never show secrets). Text: "Edit `site.config.ts` and redeploy to change these."

### 10.6 Analytics module (`features.analytics`)
- `src/modules/analytics/`: `AnalyticsScript` in root layout behind `FeatureGate`; supports `plausible` and `ga4` via `featureOptions.analytics`; respects `NODE_ENV=production` only. E-commerce events (`add_to_cart`, `begin_checkout`, `purchase`) via a small `track(event, data)` client helper that no-ops when disabled.

## Files

Create: `src/modules/admin/{module,reports.service,audit,actions}.ts`, `src/modules/admin/components/**`, `src/app/admin/{reports,audit-log,settings,products/import}/**`, `src/app/api/admin/export/[report]/route.ts`, `src/db/schema/ops.ts`, `src/modules/analytics/**`, `docs/csv-format.md`, tests.
Modify: `src/app/admin/page.tsx`, `src/lib/action.ts`, all admin actions (audit option), `catalog/service.ts` (best sellers).

## Acceptance criteria

- [ ] Dashboard numbers match DB for seeded orders (verified by tests).
- [ ] Reports export valid CSV; only staff/admin can download.
- [ ] CSV round-trip: export → import unchanged file → no changes; invalid rows shown before commit.
- [ ] Every admin mutation creates an audit log entry.
- [ ] Settings page shows config & health without leaking secrets.
- [ ] Analytics script only present when enabled and in production.

## Tests

Reports service with fixture orders (refunds excluded, ranges), CSV parser/validator, audit wrapper in `defineAction`.

## Docs to update

AGENTS.md §2, §6, §9 · specs.md §7.2 (Ops), §9 (`audit` option) · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-10-dashboard-reports.md.
Read AGENTS.md, specs.md §7.2 (Ops), §8 (Admin), §9, and skill admin-crud.
```

## Implementation notes

_(implementer fills in)_
