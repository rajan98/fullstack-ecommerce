# Phase 09 — Optional Features I: Wishlist, Reviews, Recently Viewed, Back-in-Stock

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| done | 07 | `implement-phase`, `add-feature-module`, `db-schema-change`, `admin-crud`, `shared-code` | §5, §7.2 (Engagement), §19 |

## Goal

Implement four toggleable engagement modules following the feature-module pattern exactly, proving that each can be switched off in `site.config.ts` with zero side effects.

## Scope

**In:** `wishlist`, `reviews` (with fit feedback), `recently-viewed`, `back-in-stock` modules; feature-flags-off smoke test.
**Out:** review photos, Q&A, wishlist sharing, WhatsApp/SMS notifications.

## Tasks

### 09.1 Wishlist (`features.wishlist`)
- Schema `src/db/schema/engagement.ts`: `wishlist_items`.
- Module `src/modules/wishlist/`: manifest (accountNav "Wishlist"), service (`list`, `toggle`, `isWishlisted(productIds[])`, `moveToCart`), actions (`auth: 'user'`, `feature: 'wishlist'`).
- UI: `WishlistButton` (heart) on `ProductCard` and PDP wrapped in `<FeatureGate flag="wishlist">`; guests clicking it → sign-in with `next`. Header heart icon with count. `/wishlist` page (`requireFeature` + `requireUser`) with grid, remove, move to cart.

### 09.2 Reviews (`features.reviews`, options `featureOptions.reviews`)
- Schema: `reviews` (rating check 1–5, optional `fit`, unique per product+user).
- Service: `listApproved(productId, page)`, `getSummary(productId)` (avg + histogram), `canReview(userId, productId)` (if `requirePurchase`: has a `delivered` order containing the product), `submit` (status `approved` if `autoApprove` else `pending`; `is_verified_purchase`), `moderate(id, status)` (staff+admin), `recalculateProductRating(productId)` → updates `products.rating_avg/count` in the same TX; revalidate product tag.
- UI: PDP reviews section (summary, histogram, **fit summary** "68% say true to size" near the size selector, list with review date in IST, pagination, write-review dialog when eligible with fit question for apparel/footwear), stars on `ProductCard` (hidden when disabled), JSON-LD `aggregateRating` only when enabled and count > 0.
- Admin `/admin/reviews`: DataTable filter by status; approve/reject/delete; manifest adminNav (staff+admin).
- Customer `/account/orders/[number]`: "Review" link per delivered item.

### 09.3 Recently viewed (`features.recentlyViewed`)
- Client-only: `localStorage` list of last 12 product ids (no DB). `TrackView` client component on PDP; `RecentlyViewed` strip on PDP and home that fetches cards through a public server action `getProductCards(ids)` (validates ≤12 UUIDs).

### 09.4 Back-in-stock alerts (`features.backInStock`)
- Schema: `back_in_stock_requests`.
- PDP: when the selected size is out of stock, show "Notify me" (email; prefilled for users) instead of Add to cart → `requestBackInStock` action (`auth:'public'`, rate-limited in P12, honeypot).
- When stock goes from 0 → >0 (inventory adjust in admin, return received, CSV import) the catalog service calls `backInStock.notify(variantId)` behind `isEnabled('backInStock')` → sends `BackInStock` email (product image, color/size, link) once, sets `notified_at`.
- Admin: count of pending requests per variant shown in inventory page (behind flag).

### 09.5 Flags-off smoke test
- `tests/features-off.test.ts` (or Playwright in P12): with every optional flag `false`, render/import home, PLP, PDP, account, admin nav → no errors, no gated UI, gated routes 404, gated actions return `Feature disabled`. Use `withConfig(overrides)` from `tests/helpers/config.ts` (P00).

## Files

Create: `src/db/schema/engagement.ts`, `src/modules/{wishlist,reviews,recently-viewed,back-in-stock}/**`, `src/app/(shop)/wishlist/page.tsx`, `src/app/admin/reviews/**`, `src/emails/BackInStock.tsx`, `tests/features-off.test.ts`.
Modify: `ProductCard`, PDP, Header, home, inventory page, catalog service (stock hook), registry, `src/db/schema/index.ts`.

## Acceptance criteria

- [x] Each feature works when enabled.
- [x] Setting each flag to `false` removes all its UI, nav, routes (404) and actions; build passes.
- [x] Only eligible users can review; one review per product per user; moderation updates product rating; fit summary shows.
- [x] Wishlist requires sign-in; move-to-cart respects stock (asks for size when needed).
- [x] Recently viewed persists across reloads, never shows current product.
- [x] Restocking a size emails each subscriber exactly once.

## Tests

Service tests for wishlist toggle, review eligibility/moderation/rating recalculation, back-in-stock notify-once; flags-off smoke test.

## Docs to update

AGENTS.md §2, §9 · specs.md §5 (if pattern refined), §7.2, §19 · skill `add-feature-module` (refine with real file examples from this phase) · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-09-engagement-features.md.
Read AGENTS.md, specs.md §5, §7.2 (Engagement), §19, and skill add-feature-module. Build each feature as an independent module.
```

## Implementation notes

- Built as four modules: `wishlist`, `reviews`, `recently-viewed`, `back-in-stock` (see `docs/specs/engagement.md`); migration `0008`.
- Deviations (specs §17 D78–D81): back-in-stock emails any unnotified request of an in-stock variant (claimed first) instead of detecting 0 → >0; `getWishlistIds` replaces `isWishlisted(ids)`; the public action is `getRecentProductsAction`.
- Restock hook is `catalog/restock.ts`, called after commit from stock adjustments, order cancellation and received returns (CSV import doesn't exist yet: call it there).
- `runAfterResponse` (`lib/background.ts`) is now shared with shipping's auto-booking.
- Verified in the browser and with every flag off (tests, build, runtime 404).
- Follow-ups: rate limit "Notify me" and review submit (P12); recalculate ratings if account deletion is added.
