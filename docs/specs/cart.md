# Cart (Phase 05)

Guest and user carts, mini-cart drawer and `/cart`, merged on sign-in.

## Where things are

| Path | Purpose |
|------|---------|
| `src/db/schema/cart.ts` | `carts` (one per user), `cart_items` (one per variant, `seen_price`) |
| `src/modules/cart/service.ts` | All reads/writes; every function takes a cart id |
| `src/modules/cart/identity.ts` | Cart of the current request (session, else `cart_id` cookie) |
| `src/modules/cart/{view,limits,cookie,schemas}.ts` | Pure: totals + optimistic changes, quantity caps, cookie, Zod |
| `src/modules/cart/actions.ts` | `addToCart`, `updateCartItem`, `changeCartItemSize`, `removeCartItem` (public) |
| `src/modules/cart/components/` | `HeaderCart` → `CartButton` (+ drawer), `AddToCartButton`, `CartLines`, `CartPageContents`, `useCart` |
| `src/app/(shop)/cart/page.tsx` | Cart page |
| `src/lib/auth.ts` `hooks.after` | Merges the guest cart into the user's on any new session |

## How to

**Add an "Add to cart" button** → `<AddToCartButton variantId={…}>`; it opens the drawer and focus returns to the button on close (`openCartDrawer`).

**Checkout (P06)** → `validateForCheckout(await getCurrentCartId())` returns the view or throws; after an order, `clearCart(cartId)`. Price totals with the pricing engine (§11.1); cart `subtotal` is display only. Replace `CheckoutButton` with a link.

**New cart change** → service function (lock with `lockCart`, filter lines by cart id) → schema → action ending in `updated(cartId)` → `CartChange` in `view.ts` if it should be optimistic.

## Rules

| Rule | Why |
|------|-----|
| Line lookups always filter by cart id | A line id alone can't touch another cart |
| A guest cookie only opens carts with no user | Leaked ids can't open user carts |
| Quantity ≤ `min(stock, 99)` unless backorder; product must be active | `limits.ts` |
| Prices are read live; `seen_price` only drives the "price changed" warning, reset when the line changes | Server is the source of truth |
| Over-stock lines show the capped quantity (not saved) with a warning; later changes start from the shown quantity; unavailable lines are excluded from totals | Reads don't write |

## Gotchas

- Only server actions may create a cart (`getCurrentCartId({ create: true })`): cookies can't be set while rendering.
- Actions call `refresh()` so the header badge and `/cart` re-render; no client copy of the cart.
- Wrap client calls of cart actions in `safely()`: a network failure rejects the promise and, inside a transition, would show the error page.
- The merge hook runs for password, Google and email-verification sign-ins; sign-in/out already reload the page.
- Guest carts older than 30 days aren't deleted yet — **TODO (P12)** `/api/cron/cleanup` using `carts.updated_at`.
