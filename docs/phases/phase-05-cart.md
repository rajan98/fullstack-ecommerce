# Phase 05 — Cart

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| done | 04 | `implement-phase`, `db-schema-change` | §7.2 (Cart), §9, §11 |

## Goal

A reliable cart for guests and signed-in users: cookie-identified guest carts, user carts, merge on sign-in, live price/stock validation, mini-cart drawer and cart page with optimistic updates.

## Scope

**In:** `carts`/`cart_items` tables, cart service + actions, cookie identity, merge, add-to-cart on PDP/cards, drawer, `/cart` page, header badge.
**Out:** coupons in cart (P10), shipping/tax breakdown (P06 shows them at checkout; cart shows subtotal + savings only).

## Tasks

### 05.1 Schema
- `src/db/schema/cart.ts`: `carts`, `cart_items` per specs §7.2 (unique `(cart_id, variant_id)`, partial unique on `carts.user_id`), RLS, migrate.

### 05.2 Cart identity (`src/modules/cart/identity.ts`)
- Guest: httpOnly, `secure`, `sameSite=lax` cookie `cart_id` (UUID, 30 days). Created lazily on first add.
- Signed-in: cart with `user_id`. `getCurrentCart({ create })` resolves session → user cart, else cookie cart.
- **Merge:** after sign-in (Better Auth `hooks.after` on sign-in/sign-up, or lazily in `getCurrentCart` when both exist): move guest items into user cart (sum quantities, cap at stock), delete guest cart, clear cookie.

### 05.3 Service (`src/modules/cart/service.ts`)
- `getCartView()` → `{ id, lines: [{ id, variantId, productName, brand, color, size, slug, imageUrl (color image), unitPrice, mrp, quantity, lineTotal, maxQuantity, available }], itemCount, subtotal, mrpTotal, savings, warnings: string[] }`. Prices read live from variants; warnings when a variant is out of stock, archived, or qty reduced.
- `changeSize(lineId, newVariantId)` — swap size/color in place (same product), respecting stock.
- `addItem(variantId, qty)`, `updateQuantity(lineId, qty)` (0 = remove), `removeItem(lineId)`, `clear()`, `validateForCheckout()` → throws if any line unavailable.
- Quantity cap: min(stock, 99) unless backorder; product must be active.
- Ownership check: line must belong to current cart.

### 05.4 Actions (`cart/actions.ts`)
- `addToCart`, `updateCartItem`, `removeCartItem` — `auth: 'public'`; Zod-validated; return the updated `CartView`.

### 05.5 UI
- `AddToCartButton` (PDP with quantity, ProductCard quick-add for single-variant products) → opens `CartDrawer`.
- `CartDrawer` (Sheet): lines, qty stepper, remove, subtotal, "View cart", "Checkout".
- Header `CartButton` with item count badge (server-rendered count; refreshes after actions via `router.refresh()` or returned state).
- `/cart` page: lines (image, brand, name, color, **size dropdown** to change size, qty stepper, price + MRP strike), warnings banner, price details box (Total MRP, Discount on MRP, Subtotal, "You save ₹X"), "Shipping & GST calculated at checkout" note (prices already GST-inclusive when configured), Checkout CTA, empty state with "Continue shopping".
- Optimistic updates with `useOptimistic`; rollback + toast on error.

### 05.6 Maintenance
- Add stale guest cart cleanup to `/api/cron/cleanup` later (P12) — leave TODO note in phase notes only.

## Files

Create: `src/db/schema/cart.ts`, `src/modules/cart/{module,identity,service,actions,schemas}.ts`, `src/modules/cart/components/{AddToCartButton,CartDrawer,CartButton,CartLines,QuantityStepper}.tsx`, `src/app/(shop)/cart/page.tsx`, tests.
Modify: PDP, `ProductCard`, `Header`, `src/lib/auth.ts` (merge hook).

## Acceptance criteria

- [x] Guest can add/update/remove items; cart persists across reloads (cookie).
- [x] Signing in merges guest cart into user cart without duplicates; quantities capped by stock.
- [x] Cannot add archived product or exceed stock (unless backorder); clear error toasts.
- [x] Price change in admin reflects in cart with a warning.
- [x] Cart badge count is correct after every action; drawer works on mobile.
- [x] Cannot modify another cart's line by id (ownership enforced).

## Tests

Service tests: add same variant twice increments; cap at stock; merge logic; ownership; warnings for archived/out-of-stock; action input validation.

## Docs to update

AGENTS.md §2, §9 · specs.md §7.2 (Cart), §17 (merge strategy chosen) · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-05-cart.md.
Read AGENTS.md, specs.md §7.2 (Cart), §9, §11.1. Use skill db-schema-change for the tables.
```

## Implementation notes

How-to and rules: [docs/specs/cart.md](../specs/cart.md).

- Merge runs in Better Auth `hooks.after` (D53). New column `cart_items.seen_price` (D54), migration `0004`.
- Added `changeCartItemSizeAction` for the size picker; `CartDrawer` lives inside `CartButton`.
- `QuantityStepper` is shared (`components/shared/storefront`) instead of the cart module.
- Card quick add shows only for products with a single variant (`ProductCardData.quickAddVariantId`).
- Checkout button is disabled until P06, which must call `validateForCheckout` and `clearCart`.
- Network failures of cart actions are caught (`safely`); admin row actions from P03 don't catch them yet (P12 error handling).
- **TODO (P12):** delete guest carts with `updated_at` older than 30 days in `/api/cron/cleanup`.
