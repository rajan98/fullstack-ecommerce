# Phase 06 — Checkout, Payments & Order Creation

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| done | 05 | `implement-phase`, `db-schema-change`, `add-provider-adapter`, `shared-code` | §3 (`tax`, `payments`, `shipping`), §6.2, §6.4, §7.2 (Orders), §11, §12, §18, §19 |

## Goal

Turn a cart into a paid (Razorpay) or COD-confirmed order safely: GST tax engine, pricing engine, checkout page with Indian address flow, payment port with **Razorpay + Cash on Delivery** (each toggled in `config.payments`), atomic order creation with stock reservation and GST snapshot, FY-based invoice numbering, idempotent webhooks, pending-order expiry, confirmation emails.

## Scope

**In:** orders/payments/document-sequence schema, tax module, pricing engine, checkout UI, `placeOrder`, Razorpay client flow + webhook, COD rules (fee, min/max, serviceability), shipping rates via `getShipping()` (manual/flat), invoice number issuance, success/retry/cancel handling, expiry cron, confirmation + admin emails.
**Out:** admin order management, invoice document UI & refunds (P07), Shiprocket live rates (P08), coupons (P10 hooks into pricing), Stripe (P14).

## Tasks

### 06.1 Schema (`src/db/schema/orders.ts`)
- `orders`, `order_items` (with GST snapshot columns), `payments`, `payment_events`, `document_sequences` + enums `order_status` (`pending_payment, confirmed, processing, shipped, delivered, cancelled, refunded`), `payment_status`, `payment_record_status`, `document_kind` per specs §7.2.
- `CREATE SEQUENCE order_number_seq` (custom SQL migration). Order number = `${orderNumberPrefix}-${nextval padded to 6}`.
- Indexes: `orders(user_id)`, `orders(email)`, `orders(phone)`, `orders(status)`, `orders(created_at)`, `orders(expires_at) where status='pending_payment'`, `payments(provider_ref)`. RLS on all.

### 06.2 Tax module (`src/modules/tax/`) — write with tests FIRST
- `engine.ts` exactly per specs §18.3: `resolveTaxClass`, `calculateLineTax`, `splitGst`, `calculateChargeTax`; supports `mode: gst | simple | none`, inclusive/exclusive, slabs, unregistered seller (zero tax).
- Exhaustive tests (table-driven): ₹999 apparel inclusive intra-state (5%, CGST/SGST split, odd paise), ₹2,625 vs ₹2,626 inclusive at the 5%/18% boundary, ₹3,499 footwear inter-state (IGST 18%), exclusive mode, discount pushing a unit below the slab threshold, shipping at highest item rate, fixed shipping rate, COD fee tax, `mode: none`, empty GSTIN.

### 06.3 Pricing engine (`src/modules/checkout/pricing.ts`)
- Pure, per specs §11.1, composing the tax engine. Input: lines (variantId, unitPrice, mrp, qty, product tax info, categoryId), shipping amount, optional discount `{ type, value, maxDiscount, appliesToCategoryIds }` (P10), payment method, place of supply, config. Output per specs §11.1 incl. per-line tax snapshot.
- `allocateDiscount` (largest-remainder) exported and registered in specs §19.
- `src/modules/shipping/service.ts`: `getAvailableShippingMethods({ pincode, subtotalAfterDiscount, parcel, cod })` → uses `getShipping()`; with `shipping.rates='flat'` returns config methods (free over threshold). Shiprocket live quotes plug in at P08 with no change here.
- Tests: totals equal Σ line totals; discount allocation sums exactly; free-shipping threshold; COD fee only for COD.

### 06.4 Payment port & adapters
- `src/core/ports/payment.ts` per specs §6.2.
- `src/adapters/payment/razorpay.ts` (official `razorpay` Node SDK or REST via fetch — adapter-only):
  - `createPayment` → Razorpay Order `{ amount (paise), currency 'INR', receipt: orderNumber, notes: { orderId } }` → `{ kind: 'client', providerRef: razorpayOrderId, clientPayload: { keyId, razorpayOrderId, amount, currency, name: config.site.name, image: logo URL, prefill: { name, email, contact }, theme: { color: config.theme.colors.primary } } }`.
  - `verifyClientPayment({ razorpay_order_id, razorpay_payment_id, razorpay_signature })` → HMAC-SHA256(`order_id|payment_id`, key secret), `timingSafeEqual`.
  - `parseWebhook` → verify `X-Razorpay-Signature` (HMAC of raw body with `RAZORPAY_WEBHOOK_SECRET`); map `payment.captured` / `order.paid` → succeeded (amount checked), `payment.failed` → failed, `refund.processed` → refund.succeeded; others → ignored. Event id from `x-razorpay-event-id` header.
  - `refund({ paymentId, amount })` → Refunds API.
- `src/adapters/payment/cod.ts`: `createPayment` → `{ kind:'offline' }`; `parseWebhook` throws; `refund` → manual (`{ refundRef: 'manual' }`).
- `src/adapters/payment/index.ts`: `getPayment(id)`, `getEnabledPayments()` (reads `config.payments.*.enabled`, key order).
- Contract test `tests/contracts/payment.contract.ts` (COD always; Razorpay with **test-mode** keys if present).

### 06.5 Checkout service (`src/modules/checkout/service.ts`)
- `getCheckoutView()` → cart lines, saved addresses (if user), shipping methods, available payment methods (COD filtered by min/max and serviceability), totals preview.
- `previewTotals({ addressStateCode?, pincode?, shippingMethodId, paymentMethod })` → `calculateTotals` result (shows CGST+SGST or IGST correctly once state is known).
- `placeOrder(input)`:
  1. `cart.validateForCheckout()`; re-read variants + product tax info; check serviceability & COD rules; compute totals server-side.
  2. Transaction: insert order (`pending_payment`, `expires_at`, `place_of_supply`, `seller_gstin`, `customer_gstin?`, tax totals, `cod_fee`), insert order_items snapshots (name, variant title, color, size, sku, image_key, HSN, unit price, discount, taxable value, rate bps, CGST/SGST/IGST), conditional stock decrement per line (`decrementIfAvailable` → `OutOfStockError` rollback), inventory movements (`sale`), `payments` row (`pending`).
  3. After commit: `getPayment(method).createPayment(...)`; store `provider_ref`.
  4. COD (`offline`) → `transition(confirmed)`, `payment_status='pending'`.
  5. Razorpay → return `clientPayload`; cart cleared only after confirmation.
  6. On provider error after commit → cancel order + restock, return error.
- `confirmRazorpayPayment(payload)` (action, `auth:'public'`, ownership via `order_access` cookie or session) → `verifyClientPayment` → amount/order match → `markPaymentSucceeded` → clear cart.
- `markPaymentSucceeded(event)`, `markPaymentFailed(event)`, `cancelPendingOrder(orderId, reason, { restoreCart })` — idempotent, all through `ordersService.transition()`.

### 06.6 Orders core (`src/modules/orders/`)
- `state.ts`: transition map + `canTransition()`, `nextActions()` per specs §12 (tests).
- `service.ts`: `transition(orderId, to, { actorId?, reason? })` (validates, updates, restocks on cancel, on first `confirmed` issues invoice number via `nextDocumentNumber(tx, 'invoice', now)` → `${invoicePrefix}/${fy}/${seq6}` + `invoiced_at`; emits emails after commit). `getOrderByNumberForViewer(number, { userId?, email?, phone? })`.
- `src/lib/db-helpers.ts`: add `nextDocumentNumber` (row-locked upsert on `document_sequences`) and `decrementIfAvailable`; register in specs §19. Concurrency test: 20 parallel confirmations → 20 unique consecutive numbers.

### 06.7 Checkout UI `/checkout`
- If cart empty → redirect `/cart`. If not signed in and `!features.guestCheckout` → sign-in with `next=/checkout`.
- Single page, sections: Contact (email, +91 mobile; prefilled for users), Delivery address (saved address picker or shared `AddressForm`; PIN triggers serviceability check + state autofill where possible; "save to account"), Billing (same as shipping toggle; optional GSTIN "for business purchase" via `GstinInput`), Shipping method, Payment method (radio from `getEnabledPayments()`; COD shows fee and disabled reason when not allowed), Order note, Price details (Total MRP, Discount on MRP, Subtotal, Shipping, COD fee, "Includes ₹X GST" or CGST/SGST/IGST lines when exclusive, Total; sticky on desktop, collapsible on mobile), Place order (pending state; idempotency `checkoutAttemptId`, duplicate within 60s rejected).
- Razorpay: load `https://checkout.razorpay.com/v1/checkout.js` only when needed (`RazorpayCheckout` client component in `modules/checkout/components/`), open with `clientPayload`; `handler` → `confirmRazorpayPayment` → `/checkout/success`; `modal.ondismiss` → stay on a "Payment pending — Retry / Cancel order" state.

### 06.8 Return pages & webhooks
- `/checkout/success?order=SN-000123`: order summary if viewer owns it (session user or signed httpOnly `order_access` cookie set at placement); if `pending_payment`, poll every 3s (max 60s) via `router.refresh()`; shows "Retry payment" if still pending.
- `retryPayment(orderNumber)` action → new Razorpay order for same order if not expired.
- `/checkout/cancel?order=…` route handler: `cancelPendingOrder(..., { restoreCart: true })` → redirect `/cart`.
- `src/app/api/webhooks/[provider]/route.ts`: `runtime = 'nodejs'`; raw body; `getPayment(provider).parseWebhook(req)`; insert `payment_events` (on conflict → 200); dispatch; 200. Invalid signature → 400.

### 06.9 Expiry cron
- `src/app/api/cron/expire-orders/route.ts` (Bearer `CRON_SECRET`): cancel `pending_payment` orders with `expires_at < now()` (batch 100) + restock.
- `vercel.json` cron every 15 min.

### 06.10 Emails
- `src/emails/{OrderConfirmation,AdminNewOrder}.tsx` using shared `EmailLayout`, `OrderItemsTable` (image, name, color/size, qty, price), `AddressBlock`; amounts via `formatMoney`, dates via `formatDateTime` (IST). `notifications/send.ts`: `sendOrderConfirmation(orderId)`, `notifyAdminsNewOrder(orderId)` on transition to `confirmed`.

## Files

Create: `src/db/schema/orders.ts`, `src/modules/tax/{engine,engine.test}.ts`, `src/core/ports/payment.ts`, `src/adapters/payment/{index,razorpay,cod}.ts`, `src/modules/checkout/{module,pricing,service,actions,schemas}.ts`, `src/modules/checkout/components/{CheckoutForm,PriceDetails,PaymentMethods,RazorpayCheckout}.tsx`, `src/modules/shipping/{module,service}.ts`, `src/modules/orders/{module,state,service}.ts`, `src/app/(shop)/checkout/{page,success/page}.tsx`, `src/app/(shop)/checkout/cancel/route.ts`, `src/app/api/webhooks/[provider]/route.ts`, `src/app/api/cron/expire-orders/route.ts`, `vercel.json`, `src/emails/components/{OrderItemsTable,AddressBlock}.tsx`, emails, `tests/helpers/factories.ts`, tests.
Modify: `src/config/env.ts`, `.env.example`, cart service (clear/restore), `notifications/send.ts`, `src/lib/db-helpers.ts`, `src/adapters/shipping/manual.ts` (rates).

## Acceptance criteria

- [x] COD order: places, stock decremented, order `confirmed`/`payment pending`, COD fee applied, invoice number issued, emails sent, cart cleared.
- [x] COD hidden/disabled when `payments.cod.enabled=false`, outside min/max, or PIN not COD-serviceable.
- [ ] Razorpay test-mode order: Checkout.js → pay (test UPI/card) → client verification → `confirmed`/`paid`; webhook replay does nothing (idempotent); tampered signature rejected. _(signatures, webhook mapping and idempotency are tested; a real payment needs the owner's test keys)_
- [ ] Razorpay modal dismissed → retry works; cancel → order `cancelled`, stock restored, items back in cart; unpaid order auto-cancels after TTL. _(cancel and expiry verified; dismiss → retry needs test keys)_
- [x] Setting `payments.razorpay.enabled=false` removes it from checkout with no code changes.
- [x] GST: Karnataka seller + Karnataka address → CGST+SGST; Maharashtra address → IGST; order items store HSN, rate, taxable value, taxes; totals reconcile to the paisa.
- [x] Invoice numbers `SN/26-27/000001…` are unique and gap-free under concurrency, reset per FY (IST).
- [x] Concurrent purchase of last unit: exactly one succeeds.
- [x] Tampering with client totals/prices has no effect.
- [x] Guest checkout hidden/blocked when `features.guestCheckout=false`.

## Tests

`tax/engine.test.ts` (exhaustive), `pricing.test.ts`, `state.test.ts`, `db-helpers` sequence concurrency, checkout service integration (stock race, rollback on provider failure, COD rules, idempotent webhook), Razorpay signature tests (known vectors for client + webhook), payment contract.

## Docs to update

AGENTS.md §2, §6, §9 · specs.md §6.2, §11, §12, §17, §18, §19 · phases README · README (Razorpay test mode + local webhook tunnel, e.g. `ngrok http 3000` → Razorpay dashboard webhook URL).

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-06-checkout-payments.md.
Read AGENTS.md, specs.md §3 (tax, payments, shipping), §6.2, §6.4, §7.2 (Orders), §11, §12, §18, §19.
Use skills db-schema-change, add-provider-adapter and shared-code.
Write tax/engine.ts, pricing.ts and state.ts with tests FIRST, then services, then UI. Use Razorpay TEST keys only.
```

## Implementation notes

_Owner note (2026-12-29): no Razorpay credentials yet. Build the Razorpay adapter and checkout fully, but keep `payments.razorpay.enabled: false` in `site.config.ts`; the owner will add `RAZORPAY_*` keys and test later. Verify with signature unit tests (known vectors) and COD end-to-end._

Built 2026-12-29. How it works: [docs/specs/checkout.md](../specs/checkout.md).

**Deviations** (specs §17 D57–D62)
- No `/checkout/cancel` route (cancel is an action); the Razorpay widget opens on the order page.
- Cart lines are removed on confirmation, not placement.
- Port: no `lineItems`/return URLs; events keyed by `providerRef`. Razorpay via `fetch`.
- `getAvailableShippingMethods` returns raw amounts; `pricing.ts` applies `freeOver`.
- `nextActions()` returns target statuses. `order_events` and transition actor/reason come in P07.
- No state autofill from PIN (manual shipping has no PIN → state data).

**Follow-ups**
- P07: handle `refund.succeeded`, refund payments that arrive for cancelled orders (logged today), credit notes.
- P10: pass `discount` into both quote and order pricing.
- Go-live: set `tax.gst.gstin` and `CRON_SECRET`; Vercel Hobby can't run a 15-minute cron.
