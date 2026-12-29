# Phase 08 — Shipping Integration: Shiprocket

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| done | 07 | `implement-phase`, `add-provider-adapter`, `db-schema-change`, `shared-code` | §3 (`shipping`), §4, §6.4, §7.2 (`shipments`, `integration_tokens`), §12 |

## Goal

Implement the Shiprocket adapter behind the `ShippingProvider` port so that switching `providers.shipping` from `'manual'` to `'shiprocket'` (plus env credentials) enables live serviceability, optional live courier rates, AWB creation, labels, pickup scheduling and tracking webhooks — with **no business-code changes**. Ships **disabled** (`providers.shipping: 'manual'`).

## Scope

**In:** Shiprocket adapter, token caching, admin shipments page, auto/manual shipment creation, tracking webhook + polling cron, status mapping to orders, doctor checks, docs.
**Out:** COD remittance reconciliation, NDR (non-delivery report) actions, return pickups via Shiprocket (manual in v1 — note for later), multi-pickup-location routing.

## Background (Shiprocket API — verify against current docs at https://apidocs.shiprocket.in before coding)
- Base URL `https://apiv2.shiprocket.in/v1/external`.
- Auth: `POST /auth/login` with API user email/password → bearer token (valid ~10 days). Create the API user in Shiprocket panel → Settings → API.
- Serviceability & rates: `GET /courier/serviceability/` (`pickup_postcode`, `delivery_postcode`, `weight` kg, `cod` 0/1, `declared_value`).
- Create order: `POST /orders/create/adhoc` → `order_id`, `shipment_id`.
- Assign AWB: `POST /courier/assign/awb` (`shipment_id`, optional `courier_id`).
- Pickup: `POST /courier/generate/pickup`; Label: `POST /courier/generate/label`.
- Tracking: `GET /courier/track/awb/{awb}`; webhooks configured in panel (Settings → API → Webhooks) with a security token header.
- Cancel: `POST /orders/cancel` (`ids` = Shiprocket order ids).

## Tasks

### 08.1 Schema
- `integration_tokens` table (ops/integrations file); extend `shipments` with any columns from specs §7.2 not added in P07. Migrate.

### 08.2 Adapter `src/adapters/shipping/shiprocket.ts`
- Small internal `shiprocketFetch(path, init)` helper: adds bearer token from `getToken()`; on 401 refreshes token once and retries; maps errors to `AppError` with Shiprocket's message; 15s timeout.
- `getToken()`: read `integration_tokens` row `shiprocket`; refresh if missing or expiring within 24h; store new token + expiry (9 days to be safe).
- Implement every `ShippingProvider` method (specs §6.4):
  - `checkServiceability` / `getRates` → serviceability API; map `available_courier_companies` → `RateQuote[]` (amount in paise, `etd` → etaDays, `cod` flag). Pick per `config.shipping.shiprocket.courierSelection`.
  - `createShipment` → create adhoc order (order number, IST order date `YYYY-MM-DD HH:mm`, pickup location from config, billing = shipping address, `payment_method` `Prepaid`/`COD`, items with `hsn`, `sub_total` in rupees, parcel dims/weight in kg) → assign AWB (preferred courier id from checkout quote if any) → return ids, AWB, courier, tracking URL.
  - `schedulePickup`, `track`, `cancelShipment`.
  - `parseWebhook` → verify `x-api-key` header equals `SHIPROCKET_WEBHOOK_TOKEN` (constant-time); map Shiprocket status codes/labels → `ShipmentStatus` (table in code + spec); eventId = `${awb}:${current_status_id}:${timestamp}`.
- Units: rupees ↔ paise and grams ↔ kg conversions via shared helpers (add `gramsToKg` to `lib/utils.ts` if needed and register in specs §19).
- Register in `src/adapters/shipping/index.ts`; env validation (`SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_WEBHOOK_TOKEN`) required only when selected.

### 08.3 Shipping service integration (`src/modules/shipping/service.ts`)
- `createShipmentForOrder(orderId, { courierId? })` → `getShipping().createShipment()` → insert/update `shipments`, order event, transition `confirmed → processing` if needed. Parcel = sum of variant `weight_grams` (fallback `defaultParcel`).
- Auto mode: if `shipping.shiprocket.autoCreateShipment`, call after order confirmation (after commit; failures logged + admin alert, never block checkout). If `autoSchedulePickup`, schedule right after.
- `applyTrackingUpdate(event)`: idempotent via `payment_events`-style check (reuse a generic `webhook_events` approach or a unique key on shipment events — pick one, record in §17); update shipment status/events; `picked_up`/`in_transit` ⇒ order `shipped` (sends shipped email with AWB link); `delivered` ⇒ order `delivered` (+ `delivered_at`, starts return window); `rto` ⇒ order event + admin email.
- Checkout: when `shipping.rates = 'provider'`, `getAvailableShippingMethods` returns live quotes (cache 10 min per pincode+weight+cod in memory); otherwise flat methods. COD availability from serviceability.

### 08.4 Routes
- `src/app/api/webhooks/shipping/[provider]/route.ts` (nodejs runtime, raw body).
- `src/app/api/cron/sync-shipments/route.ts` — every 2h, `track()` active shipments not updated in 6h (fallback if webhooks fail). Add to `vercel.json` with IST comment.
- `/api/shipping/serviceability` now uses Shiprocket when enabled (no code change if P04 used `getShipping()` — verify).

### 08.5 Admin UI
- `/admin/shipments`: DataTable (order, AWB, courier, status, last update, pickup date), filters by status; bulk "Create shipments" / "Schedule pickup" / "Download labels".
- Order detail (P07) shipment panel: when provider = shiprocket show "Create shipment" (with courier quotes dropdown), "Schedule pickup", "Label", "Cancel shipment", tracking timeline; when manual keep the P07 "Add tracking" dialog. Same component, branches on `getShipping().id` — no duplicate panels.
- Shipping module manifest adds `adminNav` Shipments (staff+admin).

### 08.6 Doctor & docs
- `pnpm run doctor`: when shiprocket selected → login works, pickup location exists (`GET /settings/company/pickup`), webhook token set.
- `docs/shiprocket.md` (short): create API user, pickup location name must match config, webhook URL `https://<domain>/api/webhooks/shipping/shiprocket` + token, enable steps:
  1. Set env vars. 2. `providers.shipping: 'shiprocket'`. 3. Optional `shipping.rates: 'provider'`, `autoCreateShipment: true`. 4. `pnpm run doctor`. 5. Redeploy.

## Files

Create: `src/adapters/shipping/shiprocket.ts`, `src/adapters/shipping/shiprocket-status.ts` (status map), `src/app/api/webhooks/shipping/[provider]/route.ts`, `src/app/api/cron/sync-shipments/route.ts`, `src/app/admin/shipments/**`, `docs/shiprocket.md`, tests.
Modify: `src/adapters/shipping/index.ts`, `src/modules/shipping/{module,service,actions}.ts`, order shipment panel, `src/config/env.ts`, `.env.example`, `vercel.json`, `scripts/doctor.ts`.

## Acceptance criteria

- [x] With `providers.shipping: 'manual'` everything from P07 still works unchanged (default).
- [ ] Switching to `'shiprocket'` with valid credentials: PDP pincode check uses live serviceability; COD hidden where not available. _(Built and tested with mocked API; not run live: no credentials.)_
- [ ] `shipping.rates: 'provider'` shows live courier quotes at checkout; server re-validates the chosen quote. _(Built; not run live.)_
- [ ] Admin can create shipment → AWB assigned → schedule pickup → download label. _(Built and tested with mocked API; not run live.)_
- [x] Webhook updates shipment + order status idempotently; invalid token → 401.
- [x] Polling cron updates stale shipments.
- [x] Shiprocket failures never block checkout; admin sees the error on the order.
- [x] Contract tests pass for `manual` always and `shiprocket` when credentials exist (use a Shiprocket test/staging account — never create real shipments in tests). _(Live suite is read-only and skipped without credentials.)_
- [x] No Shiprocket HTTP calls outside `src/adapters/shipping/`.

## Tests

Status mapping table test; webhook token verification; token refresh on 401 (mocked fetch); unit conversion; service tests for tracking → order transitions; shipping contract suite.

## Docs to update

AGENTS.md §2, §6, §9 · specs.md §3, §4, §6.4, §7.2, §8, §17 · `docs/shiprocket.md` · skill `deploy-go-live` (Shiprocket enable steps) · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-08-shipping-shiprocket.md.
Read AGENTS.md, specs.md §3 (shipping), §4, §6.4, §7.2 (shipments, integration_tokens), §12, §19, and skill add-provider-adapter.
Fetch the current Shiprocket API docs before writing the adapter; keep the provider disabled in site.config.ts when done.
```

## Implementation notes

- **Untested against the live API** (no credentials; Shiprocket has no sandbox). Before launch: `pnpm run doctor`, then one real low-value order end to end.
- Deviations (specs §17 D70–D77): webhook path is `/api/webhooks/shipping` (Shiprocket refuses URLs with `shiprocket`/`sr`/`kr`); no event table (row lock + forward-only status); manual tracking still allowed with a courier service; no label storage.
- Port changes: `automated`, `getLabelUrl`, `schedulePickup(ref, retry)`, `checkSetup`; `CreateShipmentInput.subTotal` → `orderValue`, plus `reference`, `email`, `courierId`.
- `createShipmentForOrder` (manual) moved to `modules/shipping/shipments.ts`; courier booking is `bookShipment`.
- Code review fixes: pickup retry sends `status: retry`; the checkout courier is used only if it serves the order's COD mode.
- Follow-ups: COD remittance, NDR actions, return pickups, e-way bill field for ₹50k+ shipments.
