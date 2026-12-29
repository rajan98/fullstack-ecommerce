# Order management, invoices, returns (Phase 07)

Admin orders, fulfilment, refunds + credit notes, printable documents, buyer order pages, returns & exchanges, admin customers.

## Where things are

| Path | Purpose |
|------|---------|
| `src/modules/orders/service.ts` | `transition()` (only way to change status), reads |
| `src/modules/orders/{fulfilment,refunds,queries,customer}.ts` | Staff/buyer changes; refunds; lists and timeline; reorder + guest lookup |
| `src/modules/orders/{events,notify,invoice,labels,access}.ts` | Timeline, status emails, invoice lines, badges, guest cookie |
| `src/modules/orders/{admin-page,buyer-page}.ts` | Load-and-authorize helpers for pages |
| `src/modules/orders/components/` | `OrderDetail` (account + guest), `OrderTimeline`, `LookupForm`; `admin/` panels |
| `src/modules/shipping/` | Courier booking, tracking and manual shipment details: [shipping.md](shipping.md) |
| `src/modules/returns/` | `state`, `window`, `service`, `actions`, `ReturnRequestForm`, `ReturnActions` |
| `src/modules/customers/admin-{service,actions}.ts` | Customer list, roles, bans (admin only) |
| `src/components/shared/documents/` | Invoice, credit note, packing slip (A4) |
| `src/app/admin/{orders,returns,customers}/` | Admin pages |
| `src/app/(shop)/orders/`, `src/app/account/{orders,returns}/` | Buyer pages |
| `src/db/schema/{orders,returns}.ts` | `order_events`, `shipments`, `credit_notes`, `return_requests`, `return_items` |

## Rules

| Rule | Where |
|------|-------|
| Status changes only through `transition()`; extra writes go in its `apply` (same transaction) | `orders/service.ts` |
| Staff fulfil; only admins refund, cancel paid orders, or see customers | `actions.ts` files |
| Buyer actions check `canViewOrder` (owner or signed cookie) | `orders/actions.ts`, `returns/actions.ts` |
| Refunds lock the order; Razorpay gets `X-Refund-Idempotency` | `refunds.ts` |
| Credit notes only for invoiced orders, from stored tax (`reverseTax`), over what earlier notes left (`remainingLines`); credit note lines keep `key` (order item, `shipping`, `cod`) and `units` | `refunds.ts`, `invoice.ts` |
| Money checks happen under the order lock, before the gateway call (`check` in `refundOrder`) | `refunds.ts`, `returns/service.ts` |
| Returns: delivered, inside the window (IST days), not tagged `non-returnable`, not already requested | `returns/service.ts` |
| Exchange reserves the new variant on approval; received items are restocked (`return` movement) | `returns/service.ts` |

## How to

- **Add a status email:** function in `notifications/send.ts` using `sendOrderUpdate`, call it from `notify.ts`.
- **Add an admin action:** service function → `defineAction` in `actions.ts` (set `auth`) → `ActionButton` or `ActionDialog`; write a timeline event.
- **Ship with another courier API:** implement the shipping port ([shipping.md](shipping.md)); no order code changes.
- **Add an admin nav count:** `badges` in the module manifest (lazy `import()` of a count query).

## Gotchas

- Exchange replacement orders have `payment_provider = 'exchange'`, total 0 and no invoice.
- The return window starts at `shipments.delivered_at` (set by `markDelivered`).
- Signed photo links expire after 10 minutes.
- A dashboard refund arrives by webhook and is recorded once (matched by refund id in the timeline).
- Invoice numbers are never reused; integration tests restore the counters and run one file at a time.
