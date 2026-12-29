# Phase 07 — Order Management & Customer Orders

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| done | 06 | `implement-phase`, `admin-crud`, `db-schema-change`, `add-feature-module`, `shared-code` | §6.4, §7.2 (Orders), §8, §10, §12, §12.1, §18.4, §19 |

## Goal

Operate the store: admin order list/detail with fulfillment (manual shipping through the shipping port), cancellations, refunds with **credit notes**, printable **GST tax invoices** and packing slips; customer order history, tracking and guest lookup; **returns & exchanges** (feature `returns`); status emails; admin customer management.

## Scope

**In:** `order_events`, `shipments`, `credit_notes`, `return_requests`, `return_items`; admin orders + invoice/packing slip; refunds via payment adapter; manual adapter `createShipment`/`track`; customer orders pages; guest lookup; returns module; status emails; admin customers.
**Out:** Shiprocket automation (P08), reports (P11), return pickups via courier API (manual in v1).

**MVP checkpoint:** after this phase the store can operate end to end.

## Tasks

### 07.1 Schema
- `order_events`, `shipments`, `credit_notes`, `return_requests`, `return_items` per specs §7.2; migrate.
- Update `ordersService.transition()` to write an `order_events` row for every change (actor, from, to, message).

### 07.2 Orders service additions
- `listOrders(params & { status?, paymentStatus?, paymentMethod?, from?, to? })` (search by number/email/phone; date range interpreted in IST), `getOrderForAdmin(id)` (items, payments, events, shipments, credit notes, returns, customer).
- Shipping through the port: implement `manual` adapter `createShipment` (stores admin-entered carrier/AWB/URL), `track` (returns stored status), `cancelShipment`. `shipping/service.ts`: `createShipmentForOrder(orderId, input)` → `getShipping().createShipment()` → `shipments` row → transition `shipped` (auto-advance from `confirmed`). **P08 reuses this exact function for Shiprocket.**
- `markDelivered` (sets `shipments.delivered_at`, starts return window), `markCodPaid` (`payment_status pending→paid`, payment row succeeded), `cancelOrder(orderId, reason, actor)` (restock; if paid → full refund), `refundOrder(orderId, { amount, items?, reason })` (admin only; `getPayment(provider).refund({ paymentId, amount })`; COD → manual with UTR note; updates `payments.refunded_amount`, `payment_status`; full refund of delivered → `refunded`), `addNote(orderId, message)`.
- **Credit notes:** every refund creates a `credit_notes` row in the same TX — number via `nextDocumentNumber(tx, 'credit_note', now)` → `${invoicePrefix}C/${fy}/${seq6}`; taxable value and CGST/SGST/IGST reversed pro-rata from the refunded items' snapshots (shared helper in `modules/tax/engine.ts`: `reverseTax(items, amount)`).
- `customerCancelOrder(orderNumber)` — only own order, only `confirmed`, only if `config.commerce.allowCustomerCancel`.
- `reorder(orderId)` → adds available items to current cart.

### 07.3 Documents (shared, `src/components/shared/documents/`, register in specs §19)
- `InvoiceDocument` per specs §18.4 (title "Tax Invoice" or "Bill of Supply"; seller legal name/address/GSTIN from config; buyer + GSTIN; place of supply state name + code; HSN-wise lines with taxable value, rate, CGST/SGST or IGST; shipping & COD fee lines; totals; amount in words via `amountInWordsINR`; invoice date in IST).
- `CreditNoteDocument` (references original invoice no.), `PackingSlip` (no prices; SKU, color, size, qty, AWB).
- A4 print styles (`@media print`), "Print / Save as PDF" button. Used by admin and customer pages — one implementation.

### 07.4 Admin orders UI (`/admin/orders`)
- List: DataTable with number, date (IST), customer, status badge, payment badge (method + status), total; filters by status/payment/method/date range; search.
- Detail: header with status + `nextActions()` buttons, items table (color/size/HSN/tax), price & GST breakdown, customer & addresses, payment panel (provider, Razorpay payment id, refunds, credit notes), shipment panel (`ShipmentPanel` — manual: "Add tracking" dialog; designed so P08 adds Shiprocket actions in the same component), returns panel, timeline (`order_events`), internal notes, Cancel / Refund (admin only; amount or item-wise).
- `/admin/orders/[id]/invoice`, `/admin/orders/[id]/packing-slip`, credit note view.
- Orders module manifest: adminNav Orders (staff+admin), pending count badge.

### 07.5 Customer orders
- `/account/orders`: list (number, date, status, total).
- `/account/orders/[number]`: items (color/size), price details, addresses, status timeline, tracking link + AWB, Cancel (if allowed), Reorder, Download invoice, "Return / Exchange" per eligible item (if `returns` enabled).
- `/orders/lookup` (guest): order number + email **or** mobile (rate-limited in P12) → signed `order_access` cookie → order view. Generic error on mismatch.

### 07.6 Returns & exchanges module (`features.returns`, `src/modules/returns/`)
- Follow skill `add-feature-module`. `state.ts` per specs §12.1 (tests).
- Service: `getEligibleItems(orderId)` (delivered, within `windowDays` in IST, not tagged `nonReturnableTag`, qty not already returned), `createRequest` (type return/exchange, items, reason from `featureOptions.returns.reasons`, comment, up to 3 photos via storage adapter), `approve` (exchange: reserve stock of replacement variant via `decrementIfAvailable`), `reject`, `markPickupScheduled`, `markReceived` (restock returned items with movement `return`), `refund` (reuses `ordersService.refundOrder` → credit note), `completeExchange` (creates replacement order with total 0 through the order pipeline, linked in `order_events`).
- Customer: request form from order page; `/account/returns` list with status.
- Admin: `/admin/returns` DataTable + detail with actions per state; manifest adminNav Returns (staff+admin).
- Emails: `ReturnRequested`, `ReturnApproved`/`Rejected`, `RefundProcessed`, `ExchangeShipped`.

### 07.7 Emails
- Templates: `OrderShipped` (courier + AWB + tracking link), `OrderDelivered`, `OrderCancelled`, `OrderRefunded`. Sent from `transition()` after commit; logged as `order_events` type `email`.

### 07.8 Admin customers (admin only)
- `/admin/customers`: list (name, email, orders count, total spent, joined, role, banned).
- `/admin/customers/[id]`: profile, addresses, orders, change role (admin only, cannot demote yourself / last admin), ban/unban (Better Auth admin plugin).
- `customers/module.ts` adminNav Customers (admin).

## Files

Create: `src/app/admin/{orders,returns,customers}/**`, `src/app/account/{orders,returns}/**`, `src/app/(shop)/orders/lookup/page.tsx`, `src/modules/orders/{actions,schemas}.ts`, `src/modules/orders/components/**` (incl. `ShipmentPanel`), `src/modules/returns/**`, `src/components/shared/documents/*`, `src/modules/customers/components/admin/**`, emails, tests.
Modify: `src/db/schema/orders.ts`, `orders/service.ts`, `shipping/service.ts`, `src/adapters/shipping/manual.ts`, `tax/engine.ts` (`reverseTax`), `customers/service.ts`, `notifications/send.ts`, registry.

## Acceptance criteria

- [x] Admin can move an order confirmed → processing → shipped (manual AWB via shipping port) → delivered; invalid transitions not offered and rejected server-side.
- [ ] Cancel restocks; cancel of a paid Razorpay order issues a refund (test mode) + credit note; partial refund updates payment status. _(restock, credit note and partial status verified with a stand-in gateway; a real Razorpay test refund needs the owner's keys)_
- [x] COD order can be marked paid; COD refunds recorded manually with UTR.
- [x] Tax invoice prints correctly (CGST/SGST vs IGST, HSN, amount in words, IST date); "Bill of Supply" when GSTIN empty.
- [x] Credit note numbers are sequential per FY and taxes reverse correctly.
- [x] Returns: eligible items only; exchange reserves the new size and creates a linked zero-value order; refund path creates credit note; flag off → all returns UI/routes/actions gone.
- [x] Every change appears in the timeline with actor.
- [x] Customer sees orders, tracking, can cancel when allowed, reorder works.
- [x] Guest lookup works only with correct number + email/mobile.
- [x] Staff cannot refund or access customers; admin cannot remove the last admin.
- [x] Status emails delivered (console adapter in dev).

## Tests

Order service integration: transitions + events, cancel restock, refund math (partial/full) + credit-note tax reversal, COD paid, customer cancel rules, lookup authorization, last-admin protection; returns state machine + eligibility window (IST boundary), exchange stock reservation; manual shipping adapter contract.

## Docs to update

AGENTS.md §2, §9 · specs.md §6.4, §7.2, §8, §12, §18.4, §19 · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-07-orders.md.
Read AGENTS.md, specs.md §6.4, §7.2 (Orders), §8, §10, §12, §12.1, §18.4, §19, and skills admin-crud + add-feature-module.
Build shared documents (07.3) before the pages that use them.
```

## Implementation notes

Built 2026-12-29. How it works: [docs/specs/orders.md](../specs/orders.md).

**Deviations** (specs §17 D63–D69)
- No `track()` in the shipping port until P08; `cancelShipment` is used when tracking is edited.
- Return photos are per request (`return_requests.image_keys`), not per item.
- One `OrderUpdate` email template covers shipped, delivered, cancelled, refunded and return emails.
- Exchange replacements are created `confirmed` with no invoice and can't be returned.
- Guest and account order pages share `OrderDetail`; guests use `/orders/[number]`.

**Follow-ups**
- P08: Shiprocket implements `createShipment`, adds `track` + sync cron; `ShipmentPanel` gains its actions.
- Test a real Razorpay refund once keys exist.
- Ask a CA whether exchange replacements need a delivery challan.
- Unused return photos (uploaded, never submitted) aren't deleted yet (P12 cleanup).
- Set the return policy page (`/pages/returns`, P10).
