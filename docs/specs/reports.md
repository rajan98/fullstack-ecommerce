# Dashboard, reports, audit & analytics (Phase 11)

Admin insight and control: KPI dashboard, sales and GST reports, product CSV, audit log, read-only settings, analytics script.

## Where things are

| Path | Purpose |
|------|---------|
| `src/modules/admin/reports.service.ts` | KPIs, series, top products/sizes, low stock, sales reports (raw SQL) |
| `src/modules/admin/gst-summary.ts` (pure), `gst-reports.service.ts`, `gst-query.ts` | GSTR-1 style sections for a month |
| `src/modules/admin/report-table.ts` | `ReportTable` shape shared by pages and CSV |
| `src/modules/admin/{audit,audit-changes}.ts` | Audit writing/reading; what's stored from an input |
| `src/modules/admin/health.ts` | Provider checks for `/api/health` and settings |
| `src/modules/admin/components/` | `Dashboard`, `Charts` (Recharts), `ReportView`, `Settings` |
| `src/app/admin/{page,reports,reports/gst,audit-log,settings}` | Pages |
| `src/app/api/admin/export/[report]/` | CSV: `sales-<day\|product\|category\|payment\|state>`, `products` (staff), `gst-<section>` (admin) |
| `src/modules/catalog/{csv-format,import-plan,import}.ts`, `components/admin/ProductImport.tsx` | CSV import/export ([docs/csv-format.md](../csv-format.md)) |
| `src/modules/analytics/`, `src/lib/analytics.ts` | Script (production + flag + id), `TrackPurchase`, `track()` |

## Rules

| Rule | Where |
|------|-------|
| **Sales** = money collected (paid, or delivered COD) for orders **placed** in the range, minus their credit notes. Cancelled, unpaid-online and exchange orders never count | `placedOrders` CTE |
| Orders / average order include every placed order (COD not yet delivered too) | `periodTotals` |
| Product, category and size figures net off credit note lines by order item; shipping/COD fees are excluded | `soldItems` CTE |
| Days, weeks (Monday) and months are IST | `lib/date-range.ts`, `at time zone` |
| GST uses only stored order items, charge taxes and credit note lines | `gst-summary.ts` |
| An invoice of a cancelled order **without** a credit note (never paid) is listed as a cancelled document, not a sale | `gstReport` |
| Every staff/admin `defineAction` must declare `audit` (compile error otherwise); `false` only when nothing changes | `lib/action.ts` |
| `partial: true` also records failed runs (bulk courier booking, cancel + refund) | `shipping/actions.ts`, `orders/actions.ts` |

## How to

- **Audit a new admin action:** `defineAction({ …, auth: STAFF, audit: { action: 'thing.update', entityType: 'thing' } })`. The entity id comes from the result or input (`id`, `orderId`, …).
- **Add a sales report:** key in `SALES_REPORTS` + function in `reports` (returns columns and rows). Page tabs and CSV follow.
- **Add an analytics event:** extend `AnalyticsEvent`, call `track()` from a client component (value in paise).
- **Turn on analytics:** `features.analytics: true`, `featureOptions.analytics: { provider: 'plausible' | 'ga4', id }`.

## Gotchas

- Drizzle drops table names inside correlated subqueries of single-table selects, so report queries are raw SQL with CTEs.
- The DB client uses `max_pipeline: 1`: with pipelining, more than `max` (10) concurrent queries hang on Supabase's transaction pooler.
- A COD order cancelled after its month was filed drops out of that month's GST report (no credit note exists). Confirm the treatment with the store's CA.
- Settings shows credentials only as set / not set (and test or live for Razorpay). Keep it that way.
- Analytics loads only in production builds; test with `pnpm build && pnpm start`.
