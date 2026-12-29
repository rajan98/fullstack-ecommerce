# Phase 07 — Order Management & Customer Orders

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| not-started | 06 | `implement-phase`, `admin-crud`, `db-schema-change` | §7.2 (Orders), §8, §10, §12 |

## Goal

Operate the store: admin order list/detail with fulfillment, shipping/tracking, cancellations, refunds and timeline; customer order history and guest lookup; status emails; admin customer management.

## Scope

**In:** `order_events`, `shipments`, admin orders + invoice, refunds via payment adapter, customer orders pages, guest lookup, status emails, admin customers (list/detail/role/ban).
**Out:** returns/RMA workflow (future), reports (P10).

**MVP checkpoint:** after this phase the store can operate end to end.

## Tasks

### 07.1 Schema
- `order_events`, `shipments` per specs §7.2 in `orders.ts`; migrate.
- Update `ordersService.transition()` to write an `order_events` row for every change (actor, from, to, message).

### 07.2 Orders service additions
- `listOrders(params & { status?, paymentStatus?, from?, to? })` (search by number/email), `getOrderForAdmin(id)` (items, payments, events, shipments, customer).
- `addShipment(orderId, { carrier, trackingNumber, trackingUrl })` → transition `shipped` (from `processing`; auto-advance from `confirmed`).
- `markDelivered`, `markCodPaid` (`payment_status pending→paid`, payment row succeeded), `cancelOrder(orderId, reason, actor)` (restock; if paid → full refund), `refundOrder(orderId, amount, reason)` (admin only; calls `getPayment(provider).refund`; updates `payments.refunded_amount`, `payment_status`; full refund of delivered → `refunded`), `addNote(orderId, message)`.
- `customerCancelOrder(orderNumber)` — only own order, only `confirmed`, only if `config.commerce.allowCustomerCancel`.
- `reorder(orderId)` → adds available items to current cart.

### 07.3 Admin orders UI (`/admin/orders`)
- List: DataTable with number, date, customer, status badge, payment badge, total; filters by status/payment/date range; search.
- Detail: header with status + primary next action buttons (only valid transitions shown via `canTransition`), items table, totals, customer & addresses, payment panel (provider, ref, refunds), shipments panel (add tracking dialog), timeline (`order_events`), internal notes, Cancel / Refund (admin only; amount input with max).
- `/admin/orders/[id]/invoice`: print-optimized invoice/packing slip page (store branding from config, `@media print` styles, "Print" button).
- Orders module manifest: adminNav Orders (staff+admin), show pending count badge.

### 07.4 Customer orders
- `/account/orders`: list (number, date, status, total).
- `/account/orders/[number]`: items, totals, addresses, status timeline (customer-friendly labels), tracking link, Cancel button (if allowed), Reorder, Print invoice (customer variant of invoice page).
- `/orders/lookup` (guest): form number + email (rate-limited later in P11) → sets signed `order_access` cookie → shows order view. Generic error message whether order not found or email mismatch.

### 07.5 Emails
- Templates: `OrderShipped` (tracking), `OrderDelivered`, `OrderCancelled`, `OrderRefunded`. Sent from `transition()` after commit; logged as `order_events` type `email`.

### 07.6 Admin customers (admin only)
- `/admin/customers`: list (name, email, orders count, total spent, joined, role, banned).
- `/admin/customers/[id]`: profile, addresses, orders, change role (admin only, cannot demote yourself / last admin), ban/unban (Better Auth admin plugin).
- `customers/module.ts` adminNav Customers (admin).

## Files

Create: `src/app/admin/orders/**`, `src/app/admin/customers/**`, `src/app/account/orders/**`, `src/app/(shop)/orders/lookup/page.tsx`, `src/modules/orders/{actions,schemas}.ts`, `src/modules/orders/components/**`, `src/modules/customers/components/admin/**`, emails, tests.
Modify: `src/db/schema/orders.ts`, `orders/service.ts`, `customers/service.ts`, `notifications/send.ts`, registry.

## Acceptance criteria

- [ ] Admin can move an order confirmed → processing → shipped (with tracking) → delivered; invalid transitions not offered and rejected server-side.
- [ ] Cancel restocks; cancel of paid Stripe order issues refund; partial refund updates payment status.
- [ ] COD order can be marked paid.
- [ ] Every change appears in the timeline with actor.
- [ ] Customer sees orders, tracking, can cancel when allowed, reorder works.
- [ ] Guest lookup works only with correct number + email.
- [ ] Staff cannot refund or access customers; admin cannot remove the last admin.
- [ ] Status emails delivered (console adapter in dev).

## Tests

Order service integration: transitions + events, cancel restock, refund math (partial/full), COD paid, customer cancel rules, lookup authorization, last-admin protection.

## Docs to update

AGENTS.md §2, §9 · specs.md §7.2, §8, §12 · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-07-orders.md.
Read AGENTS.md, specs.md §7.2 (Orders), §8, §10, §12, and skill admin-crud.
```

## Implementation notes

_(implementer fills in)_
