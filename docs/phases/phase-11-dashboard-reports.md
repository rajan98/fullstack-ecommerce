# Phase 11 — Admin Dashboard, Reports, GST Reports & Audit

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| done | 07 (08–10 recommended) | `implement-phase`, `admin-crud`, `db-schema-change`, `shared-code` | §7.2 (Ops), §8 (Admin), §18.1, §18.5, §19 |

## Goal

Give operators insight and control: KPI dashboard, sales reports and **GST reports** (IST day/FY bucketing) with CSV export, product CSV import/export, audit log of admin actions, read-only settings/health page, and optional analytics script injection.

## Scope

**In:** dashboard, reports, GST reports, CSV import/export, `audit_logs`, settings page, `analytics` module.
**Out:** editing config from UI (by design — config is a file), BI integrations, direct GSTN filing.

## Tasks

### 11.1 Dashboard `/admin`
- `src/modules/admin/reports.service.ts`: `getKpis(range)` → revenue (paid + COD-delivered orders, minus refunds/credit notes), orders count, AOV, new customers, COD vs prepaid split, return rate, vs previous period %; `getRevenueSeries(range, bucket)`; `getOrdersByStatus()`; `getTopProducts(range, limit)`; `getTopSizes(range)`; `getLowStock(limit)`; `getRecentOrders(limit)`. **All day/week/month buckets in IST** (`AT TIME ZONE config.localization.timezone`).
- UI: range picker (Today, 7d, 30d, 90d, this FY, custom — shared `DateRangePicker`), `KpiCard`s, revenue line chart, orders-by-status donut, top products & sizes, low-stock list, recent orders. Recharts in client components; data from server.
- Dashboard is visible to staff and admin (record in specs §17 if you restrict revenue widgets to admin).

### 11.2 Reports `/admin/reports`
- Sales by day, by product, by category, by payment method (Razorpay/COD), by state; CSV export per report (route handler, role-checked, streamed). Dates in IST.
- Swap `getBestSellers` (P04) to real sales data.

### 11.3 GST reports `/admin/reports/gst` (admin) — specs §18.5
- Filters: FY + month (IST). Sections, each with CSV export: B2C summary by place of supply × rate (taxable, CGST, SGST, IGST), B2B invoices (customer GSTIN, invoice no/date, values), HSN summary (HSN, description, UQC `NOS`, qty, taxable, taxes), credit notes, document summary (invoice/credit-note number ranges, count, cancelled).
- Source data = order item snapshots + credit notes only (never recompute from current config). Totals reconcile with invoices (test).

### 11.4 Product CSV import/export
- Export all products+variants (one row per variant incl. product type, gender, color, size, MRP, price, stock, HSN, tax class; columns documented in `docs/csv-format.md`).
- Import: upload CSV → parse (`papaparse`) → validate rows with Zod → preview table with per-row errors → confirm → upsert by SKU/slug in a transaction. Images by URL optional (downloaded → storage adapter) — can be deferred; note in implementation notes. Stock increases trigger back-in-stock hook (if enabled).

### 11.5 Audit log
- Schema `src/db/schema/ops.ts`: `audit_logs`.
- `src/modules/admin/audit.ts`: `audit(ctx, { action, entityType, entityId, changes })`. Extend `defineAction` with option `audit: { action, entityType }` that writes a log after success using the handler result (`entityId`) — then add it to all admin actions (catalog, size charts, orders, shipments, returns, customers, coupons, reviews, banners, pages).
- `/admin/audit-log` (admin): DataTable filter by actor, entity, action, date (IST).

### 11.6 Settings `/admin/settings` (admin, read-only)
- Show current `site.config.ts` values (branding preview, localization, legal, tax/GST classes & slabs, shipping, payments enabled, features on/off, providers) and provider health (DB, storage, email, Razorpay, Shiprocket: configured ✓/✗, test/live mode — never show secrets). Text: "Edit `site.config.ts` and redeploy to change these."

### 11.7 Analytics module (`features.analytics`)
- `src/modules/analytics/`: `AnalyticsScript` in root layout behind `FeatureGate`; supports `plausible` and `ga4` via `featureOptions.analytics`; respects `NODE_ENV=production` only. E-commerce events (`add_to_cart`, `begin_checkout`, `purchase`) via a small `track(event, data)` client helper that no-ops when disabled.

## Files

Create: `src/modules/admin/{module,reports.service,gst-reports.service,audit,actions}.ts`, `src/modules/admin/components/**`, `src/app/admin/{reports,reports/gst,audit-log,settings,products/import}/**`, `src/app/api/admin/export/[report]/route.ts`, `src/db/schema/ops.ts`, `src/modules/analytics/**`, `src/components/shared/admin/{KpiCard,DateRangePicker}.tsx`, `docs/csv-format.md`, tests.
Modify: `src/app/admin/page.tsx`, `src/lib/action.ts`, all admin actions (audit option), `catalog/service.ts` (best sellers).

## Acceptance criteria

- [x] Dashboard numbers match DB for seeded orders (verified by tests); an order at 23:30 IST counts on that IST day.
- [x] Reports export valid CSV; only staff/admin can download; GST reports admin-only.
- [x] GST report totals reconcile exactly with issued invoices and credit notes for a month.
- [x] CSV round-trip: export → import unchanged file → no changes; invalid rows shown before commit.
- [x] Every admin mutation creates an audit log entry.
- [x] Settings page shows config & health without leaking secrets.
- [x] Analytics script only present when enabled and in production.

## Tests

Reports service with fixture orders (refunds excluded, IST ranges), GST report reconciliation, CSV parser/validator, audit wrapper in `defineAction`.

## Docs to update

AGENTS.md §2, §6, §9 · specs.md §7.2 (Ops), §9 (`audit` option), §18.5, §19 · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-11-dashboard-reports.md.
Read AGENTS.md, specs.md §7.2 (Ops), §8 (Admin), §9, §18.1, §18.5, §19, and skill admin-crud.
```

## Implementation notes

- Sales = money collected for orders placed in the range, minus their credit notes (specs §17 D88). Recent orders reuse `listOrders`.
- `DateRangePicker` wraps the existing `DateRangeFields`; ranges come from `lib/date-range.ts`.
- Exports are built in memory, not streamed (small aggregates).
- `defineAction` requires `audit` for role actions; uploads use `audit: false`.
- Product CSV adds an `exported_stock` column so an old file can't overwrite sales. Image URLs in CSV are deferred.
- **Found and fixed:** more than 10 concurrent DB queries hung on Supabase's pooler (`max_pipeline: 1` in `db/client.ts`).
- GST: invoices of never-paid cancelled orders are listed as cancelled; confirm with the CA (no credit note is issued for them).
- Migration `0010_audit_logs`. New packages: `recharts`, `papaparse`. Details: [docs/specs/reports.md](../specs/reports.md).
