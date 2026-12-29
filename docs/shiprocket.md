# Shiprocket

Shipping ships **disabled** (`providers.shipping: 'manual'`): staff book couriers themselves and type the AWB in. Shiprocket has **no sandbox** — every call acts on your real account and booking a courier charges your wallet.

## Enable

1. **API user**: Shiprocket → Settings → Additional Settings → API Users → Add New API User. Give it the *Orders*, *Courier* and *Settings* modules. The password is emailed to your account's address.
2. **Pickup location**: Settings → Pickup Addresses. Its nickname must equal `shipping.shiprocket.pickupLocation` in `site.config.ts`, and `shipping.pickup.pincode` must be its PIN code.
3. **Env** (`.env` / host): `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_WEBHOOK_TOKEN` (long random string), `CRON_SECRET`.
4. **Config**: `providers.shipping: 'shiprocket'`. Optional:
   | Key | Effect |
   |-----|--------|
   | `shipping.rates: 'provider'` | Live courier prices at checkout (preferred, cheapest, fastest). Only the preferred one gets the first method's `freeOver`. |
   | `shipping.shiprocket.courierSelection` | Preferred courier: `recommended`, `cheapest` or `fastest` |
   | `shipping.shiprocket.autoCreateShipment` | Book a courier as soon as an order is confirmed. The order moves to *processing*, so buyers can no longer cancel it themselves. |
   | `shipping.shiprocket.autoSchedulePickup` | Request pickup right after booking |
5. `pnpm run doctor` — signs in and checks the pickup location. Redeploy.
6. **Webhook**: Shiprocket → Settings → API → Webhooks. URL `https://<domain>/api/webhooks/shipping`, token type `x-api-key`, token = `SHIPROCKET_WEBHOOK_TOKEN`. Saving sends a test request, which must succeed.

> Shiprocket rejects webhook URLs containing `shiprocket`, `kartrocket`, `localhost`, `sr` or `kr` — check your domain name too.

## Daily use

| Task | Where |
|------|-------|
| Book a courier (pick from live quotes) | Order page → Create shipment, or Shipments → Book couriers |
| Pickup, label, cancel before pickup | Order page, or Shipments (select rows for bulk) |
| Ship a parcel without Shiprocket | Order page → Add tracking (works even when enabled) |
| Tracking | Webhook; cron `/api/cron/sync-shipments` every 2 h catches missed updates |

Order status follows the courier: picked up / in transit → **shipped** (buyer emailed), delivered → **delivered** (return window starts). Returns to origin email `notifications.adminEmails`; refunds are manual.

## Troubleshooting

- *Courier booking failed* on an order: the reason is in the order timeline (often an empty wallet or unserviceable PIN). Fix it and click **Create shipment** again.
- If the courier API is down, checkout and the PIN check use the flat rates from config.
- A booking that failed after Shiprocket created the order leaves a "NEW" order in their panel; a retry reuses it. Delete it there if you ship another way.
- Cancelling an order cancels its booking; if that fails, the order timeline asks you to cancel it in the panel.

## Not covered in v1

COD remittance reconciliation (mark cash collected yourself), NDR actions, return pickups (arrange in the panel), multiple pickup locations, e-way bills for shipments of ₹50,000+ (add them in the panel).
