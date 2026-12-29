# Checkout, payments & orders (Phase 06)

`/checkout`, GST, COD + Razorpay, order creation, webhooks, expiry, order emails.

## Where things are

| Path | Purpose |
|------|---------|
| `src/modules/tax/engine.ts` | GST/simple/none tax, pure (specs §18.3) |
| `src/modules/checkout/pricing.ts` | Totals, discount allocation, free shipping, pure (§11.1) |
| `src/modules/checkout/{schemas,service,actions}.ts` | Form schema; quote, place order, payments, webhooks, expiry |
| `src/modules/checkout/components/` | `CheckoutForm`, `RazorpayCheckout`, `PriceDetails`, `OrderItemList`, `ChoiceList` |
| `src/modules/orders/{state,service,access}.ts` | Status transitions, reads, guest access cookie |
| `src/modules/shipping/service.ts` | Delivery options for a PIN, parcel weight ([shipping.md](shipping.md)) |
| `src/modules/catalog/stock.ts` | Reserve/release stock + inventory movements |
| `src/adapters/payment/` | `razorpay` (REST + HMAC), `cod`, factory |
| `src/db/schema/orders.ts` | `orders`, `order_items`, `payments`, `payment_events`, `document_sequences` |
| `src/app/(shop)/checkout/` | Checkout page and `success` (order) page |
| `src/app/api/webhooks/[provider]/`, `api/cron/expire-orders/` | Webhooks, expiry (Vercel cron in `vercel.json`) |
| `src/emails/{OrderConfirmation,AdminNewOrder}.tsx` | Sent on confirmation |

## Flow

`previewCheckoutAction` (quote) → `placeOrderAction` → order `pending_payment` with stock reserved → COD: `confirmed` at once · Razorpay: order page opens the widget → `confirmRazorpayPaymentAction` and/or webhook → `confirmed`.

`orders/service.transition()` is the only way to change status. On `confirmed`: invoice number, ordered items leave the cart, emails. On `cancelled`: restock. It returns `false` when nothing changed, so callbacks can repeat.

## How to

- **Turn on Razorpay:** add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (test keys first) to `.env`, set `payments.razorpay.enabled: true`. In the dashboard: enable **automatic capture**, add a webhook to `https://<domain>/api/webhooks/razorpay` for `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`.
- **Charge GST:** set `tax.gst.gstin` (must start with `gst.stateCode`). Empty = no GST, `seller_gstin` null.
- **Add a payment provider:** adapter in `src/adapters/payment/`, `case` in its factory, `payments.<id>` in the config schema; client widgets render on the order page.
- **Expire orders locally:** `GET /api/cron/expire-orders` with `Authorization: Bearer <CRON_SECRET>`.
- **Coupons (P10):** pass `discount` to `calculateTotals` in both `getQuote` and `priceOrder`.

## Gotchas

- Each `previewCheckoutAction` quote carries a new `attemptId`, and the form re-quotes when shown again: Next keeps left pages alive (`<Activity>`), so form defaults can be stale.
- Quote and order use the same functions; change pricing in `pricing.ts`, never in a component.
- `expectedTotal` refuses orders whose real total differs from the one shown.
- A pending order holds stock, so `/checkout` redirects the buyer to it; `placeOrder` also cancels the cart's previous pending order (two tabs).
- Server actions that `redirect()` reject on the client; `safely()` rethrows that.
- Order rows are snapshots: invoices and emails never recompute prices or tax.
- A payment for a cancelled/expired order is recorded and refunded automatically (see [orders.md](orders.md)).
- Vercel Hobby only allows daily crons; use Pro or an external scheduler for the 15-minute expiry.
- Razorpay blocks some tunnel domains for webhooks (e.g. `ngrok.io`); use a staging URL or a tunnel such as zrok.
- Integration tests (`checkout/service.test.ts`) run with `TEST_DATABASE_URL` and restore the invoice counters.
