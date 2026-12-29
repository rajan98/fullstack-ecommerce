# Shipping and couriers (Phase 08)

Manual shipping (default) and Shiprocket (built, **disabled**, never run against the live API: no credentials yet). Setup for store owners: [../shiprocket.md](../shiprocket.md).

## Where things are

| Path | Purpose |
|------|---------|
| `src/core/ports/shipping.ts` | `ShippingProvider` port; `automated` = books couriers and reports tracking |
| `src/adapters/shipping/{index,manual}.ts` | Factory (`getShipping`, `getFlatShipping`), flat rates |
| `src/adapters/shipping/{shiprocket,shiprocket-status,token-store}.ts` | Shiprocket calls, status id map, token in `integration_tokens` |
| `src/modules/shipping/service.ts` | Checkout/PDP options, `parcelFor`, flat-rate fallback |
| `src/modules/shipping/shipments.ts` | Manual tracking, book/cancel, pickup, labels, lists |
| `src/modules/shipping/tracking.ts` | `applyTrackingUpdate` (webhook + cron), `syncShipments` |
| `src/modules/shipping/hooks.ts` | Auto-book on confirm, cancel booking on order cancel |
| `src/modules/shipping/status.ts` | `nextStatus`, labels, tones |
| `src/app/api/webhooks/shipping/`, `api/cron/sync-shipments/`, `api/admin/shipments/label/` | Routes |
| `src/app/admin/shipments/`, `orders/components/admin/ShipmentPanel.tsx` | Admin UI |

## Rules

| Rule | Where |
|------|-------|
| Money paise, weight grams, Dates outside the adapter; rupees, kg, IST inside | `shiprocket.ts` |
| Order status only via `transition()`; tracking goes shipped → delivered, never backwards | `tracking.ts`, `status.ts` |
| A cancelled booking is never reused: next reference is `SN-000123-2` | `shipments.ts` |
| Booking failures are staff `note` events (buyers see `shipment` events) | `shipments.ts` |
| Checkout never fails because the courier API is down | `service.ts` |

## How to

- **Add another courier aggregator:** new adapter implementing the port with `automated: true`, add to `providers.shipping` enum + factory + env keys. Services, routes and UI work unchanged (the webhook URL is the same).
- **Change a status mapping:** `shiprocket-status.ts` (+ test).
- **Test courier flows locally:** `shipments.test.ts` mocks `getShipping` with a fake; no network.

## Gotchas

- Shiprocket has no sandbox. Never call its write APIs from tests; the live contract test only reads and is skipped without credentials.
- Several Shiprocket failures answer HTTP 200 (`awb_assign_status: 0`, `label_created: 0`); check body fields.
- Webhook `current_status_id` is an *order* status; use `shipment_status_id`.
- Webhook URLs containing `shiprocket`, `sr` or `kr` are rejected by their panel.
- `orders/service.transition` imports `shipping/hooks` dynamically (shipping reads orders: avoid a static cycle).
- Buyers can cancel only `confirmed` orders; booking moves them to `processing`.
