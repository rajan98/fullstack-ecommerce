# Phase 06 — Checkout, Payments & Order Creation

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| not-started | 05 | `implement-phase`, `db-schema-change`, `add-provider-adapter` | §6.2, §7.2 (Orders), §11, §12 |

## Goal

Turn a cart into a paid (or COD-confirmed) order safely: pricing engine, checkout page, payment port with Stripe + Cash-on-Delivery adapters, atomic order creation with stock reservation, idempotent webhooks, pending-order expiry, confirmation emails.

## Scope

**In:** orders/payments schema, pricing engine, checkout UI, `placeOrder`, payment port + Stripe + COD, webhooks, success/cancel handling, expiry cron, confirmation + admin notification emails.
**Out:** admin order management & refunds UI (P07), coupons (P09 hooks into pricing), Razorpay (P13).

## Tasks

### 06.1 Schema (`src/db/schema/orders.ts`)
- `orders`, `order_items`, `payments`, `payment_events` + enums `order_status` (`pending_payment, confirmed, processing, shipped, delivered, cancelled, refunded`), `payment_status`, `payment_record_status` per specs §7.2.
- `CREATE SEQUENCE order_number_seq` (custom SQL migration). Order number = `${prefix}-${nextval padded to 6}`.
- Indexes: `orders(user_id)`, `orders(email)`, `orders(status)`, `orders(created_at)`, `orders(expires_at) where status='pending_payment'`. RLS on all.

### 06.2 Pricing engine (`src/modules/checkout/pricing.ts`)
- Pure function per specs §11.1. Input: lines (unitPrice, qty, categoryId), shipping method id, optional discount `{ type, value, maxDiscount, appliesToCategoryIds }` (used by P09), commerce config. Output totals + per-line discount allocation.
- `getAvailableShippingMethods(subtotalAfterDiscount, country)` from config.
- Exhaustive unit tests: exclusive/inclusive tax, free-shipping threshold, discount cap, rounding, zero-decimal currency.

### 06.3 Payment port & adapters
- `src/core/ports/payment.ts` per specs §6.2.
- `src/adapters/payment/stripe.ts`: `createPayment` → Stripe Checkout Session (mode `payment`, line items + shipping + tax as separate line items or `amount` lines — totals must equal our `total`; `client_reference_id = orderId`, `metadata.orderId`, `expires_at` aligned to order TTL (Stripe min 30 min)); `parseWebhook` verifies `stripe-signature` with `STRIPE_WEBHOOK_SECRET` and maps `checkout.session.completed` (paid) → succeeded, `checkout.session.expired` → expired, `checkout.session.async_payment_failed` → failed, `charge.refunded` → refund.succeeded; `refund` via Refunds API.
- `src/adapters/payment/cod.ts`: `createPayment` → `{ kind:'offline' }`; `parseWebhook` throws; `refund` → manual (returns `{ refundRef: 'manual' }`).
- `src/adapters/payment/index.ts`: `getPayment(id)`, `getEnabledPayments()`.
- Contract test `tests/contracts/payment.contract.ts` (COD always; Stripe with test keys if present).

### 06.4 Checkout service (`src/modules/checkout/service.ts`)
- `getCheckoutView()` → cart lines, saved addresses (if user), shipping methods, payment methods, totals preview.
- `placeOrder(input)`:
  1. `cart.validateForCheckout()`; re-read variants; compute totals server-side.
  2. Transaction: insert order (`pending_payment`, `expires_at`), insert order_items snapshots (name, variant title, sku, image_key, unit price), conditional stock decrement per line (`OutOfStockError` → rollback), insert inventory movements (`sale`), insert `payments` row (`pending`).
  3. After commit: `getPayment(method).createPayment(...)`; store `provider_ref`.
  4. `offline` (COD) → transition to `confirmed`, `payment_status='pending'`.
  5. Clear cart. Return `{ orderNumber, next: { redirectUrl } | { success: true } }`.
  6. On provider error after commit → cancel order + restock, return error.
- `markPaymentSucceeded(event)`, `markPaymentFailed(event)`, `cancelPendingOrder(orderId, reason, { restoreCart })` — all idempotent, all go through `ordersService.transition()`.

### 06.5 Orders core (`src/modules/orders/`)
- `state.ts`: transition map + `canTransition()` per specs §12 (tests).
- `service.ts`: `transition(orderId, to, { actorId?, reason? })` (validates, updates, restocks on cancel, emits emails after commit). `getOrderByNumberForViewer(number, { userId?, email? })`. (P07 extends with events/shipments.)

### 06.6 Checkout UI `/checkout`
- If cart empty → redirect `/cart`. If not signed in and `!features.guestCheckout` → redirect to sign-in with `next=/checkout`.
- Single page, sections: Contact (email, phone; prefilled for users; "sign in" link for guests), Shipping address (saved address picker or `AddressForm` from P02; "save to account" checkbox for users), Billing (same as shipping toggle), Shipping method (radio, recalculates totals via server action `previewTotals`), Payment method (radio from `getEnabledPayments()`), Order note, Order summary (sticky on desktop, collapsible on mobile), Place order (disabled while pending; idempotency: client generates `checkoutAttemptId`, server rejects duplicate within 60s).
- `placeOrder` action `auth: 'public'` (guest gated by feature), returns redirect URL → `window.location.assign`.

### 06.7 Return URLs & webhooks
- `/checkout/success?order=SN-000123`: shows order summary if viewer owns it (session user or `order_access` httpOnly cookie set at placement containing signed order id); if `pending_payment`, poll every 3s (max 60s) via `router.refresh()`.
- `/checkout/cancel?order=…` route handler: `cancelPendingOrder(..., { restoreCart: true })` → redirect `/cart` with toast param.
- `src/app/api/webhooks/[provider]/route.ts`: `runtime = 'nodejs'`; read raw body; `getPayment(provider).parseWebhook(req)`; insert `payment_events` (on conflict → 200); dispatch to checkout service; 200. Invalid signature → 400.

### 06.8 Expiry cron
- `src/app/api/cron/expire-orders/route.ts` (Bearer `CRON_SECRET`): cancel `pending_payment` orders with `expires_at < now()` (batch 100) + restock.
- `vercel.json` cron every 15 min.

### 06.9 Emails
- `src/emails/{OrderConfirmation,AdminNewOrder}.tsx`; `notifications/send.ts`: `sendOrderConfirmation(orderId)`, `notifyAdminsNewOrder(orderId)` sent on transition to `confirmed`.

## Files

Create: `src/db/schema/orders.ts`, `src/core/ports/payment.ts`, `src/adapters/payment/{index,stripe,cod}.ts`, `src/modules/checkout/{module,pricing,service,actions,schemas}.ts`, `src/modules/checkout/components/*`, `src/modules/orders/{module,state,service}.ts`, `src/app/(shop)/checkout/{page,success/page}.tsx`, `src/app/(shop)/checkout/cancel/route.ts`, `src/app/api/webhooks/[provider]/route.ts`, `src/app/api/cron/expire-orders/route.ts`, `vercel.json`, emails, tests.
Modify: `src/config/env.ts`, `.env.example`, cart service (clear/restore), `notifications/send.ts`.

## Acceptance criteria

- [ ] COD order: places, stock decremented, order `confirmed`/`payment pending`, emails sent, cart cleared.
- [ ] Stripe test order: redirect → pay → webhook → `confirmed`/`paid`; replaying the webhook does nothing (idempotent).
- [ ] Stripe cancel → order `cancelled`, stock restored, items back in cart.
- [ ] Unpaid Stripe order auto-cancels after TTL via cron.
- [ ] Concurrent purchase of last unit: exactly one succeeds.
- [ ] Tampering with client totals/prices has no effect.
- [ ] Guest checkout hidden/blocked when `features.guestCheckout=false`.
- [ ] Disabling Stripe in `config.providers.payments` removes it from checkout with no code changes.

## Tests

`pricing.test.ts` (exhaustive), `state.test.ts`, checkout service integration (stock race with two parallel TX, rollback on provider failure, idempotent webhook), webhook route signature rejection, payment contract.

## Docs to update

AGENTS.md §2, §6, §9 · specs.md §6.2, §11, §12, §17 (Stripe line-item strategy, access cookie) · phases README · README (Stripe CLI for local webhooks: `stripe listen --forward-to localhost:3000/api/webhooks/stripe`).

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-06-checkout-payments.md.
Read AGENTS.md, specs.md §6.2, §7.2 (Orders), §11, §12. Use skills db-schema-change and add-provider-adapter.
Write pricing.ts and state.ts with tests FIRST, then services, then UI.
```

## Implementation notes

_(implementer fills in)_
