# Phase 08 — Optional Features I: Wishlist, Reviews, Recently Viewed

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| not-started | 07 | `implement-phase`, `add-feature-module`, `db-schema-change`, `admin-crud` | §5, §7.2 (Engagement) |

## Goal

Implement three toggleable engagement modules following the feature-module pattern exactly, proving that each can be switched off in `site.config.ts` with zero side effects.

## Scope

**In:** `wishlist`, `reviews`, `recently-viewed` modules; feature-flags-off smoke test.
**Out:** review photos, Q&A, wishlist sharing.

## Tasks

### 08.1 Wishlist (`features.wishlist`)
- Schema `src/db/schema/engagement.ts`: `wishlist_items`.
- Module `src/modules/wishlist/`: manifest (accountNav "Wishlist"), service (`list`, `toggle`, `isWishlisted(productIds[])`, `moveToCart`), actions (`auth: 'user'`, `feature: 'wishlist'`).
- UI: `WishlistButton` (heart) on `ProductCard` and PDP wrapped in `<FeatureGate flag="wishlist">`; guests clicking it → sign-in with `next`. Header heart icon with count. `/wishlist` page (`requireFeature` + `requireUser`) with grid, remove, move to cart.

### 08.2 Reviews (`features.reviews`, options `featureOptions.reviews`)
- Schema: `reviews` (rating check 1–5, unique per product+user).
- Service: `listApproved(productId, page)`, `getSummary(productId)` (avg + histogram), `canReview(userId, productId)` (if `requirePurchase`: has a `delivered` order containing the product), `submit` (status `approved` if `autoApprove` else `pending`; `is_verified_purchase`), `moderate(id, status)` (staff+admin), `recalculateProductRating(productId)` → updates `products.rating_avg/count` in the same TX; revalidate product tag.
- UI: PDP reviews section (summary, histogram, list, pagination, write-review dialog when eligible), stars on `ProductCard` (hidden when disabled), JSON-LD `aggregateRating` only when enabled and count > 0.
- Admin `/admin/reviews`: DataTable filter by status; approve/reject/delete; manifest adminNav (staff+admin).
- Customer `/account/orders/[number]`: "Review" link per delivered item.

### 08.3 Recently viewed (`features.recentlyViewed`)
- Client-only: `localStorage` list of last 12 product ids (no DB). `TrackView` client component on PDP; `RecentlyViewed` strip on PDP and home that fetches cards through a public server action `getProductCards(ids)` (validates ≤12 UUIDs).

### 08.4 Flags-off smoke test
- `tests/features-off.test.ts` (or Playwright in P11): with every optional flag `false`, render/import home, PLP, PDP, account, admin nav → no errors, no gated UI, gated routes 404, gated actions return `Feature disabled`. Provide a test helper `withConfig(overrides)` to override config in tests.

## Files

Create: `src/db/schema/engagement.ts`, `src/modules/{wishlist,reviews,recently-viewed}/**`, `src/app/(shop)/wishlist/page.tsx`, `src/app/admin/reviews/**`, `tests/features-off.test.ts`, `tests/helpers/config.ts`.
Modify: `ProductCard`, PDP, Header, home, registry, `src/db/schema/index.ts`.

## Acceptance criteria

- [ ] Each feature works when enabled.
- [ ] Setting each flag to `false` removes all its UI, nav, routes (404) and actions; build passes.
- [ ] Only eligible users can review; one review per product per user; moderation updates product rating.
- [ ] Wishlist requires sign-in; move-to-cart respects stock.
- [ ] Recently viewed persists across reloads, never shows current product.

## Tests

Service tests for wishlist toggle, review eligibility/moderation/rating recalculation; flags-off smoke test.

## Docs to update

AGENTS.md §2, §9 · specs.md §5 (if pattern refined), §7.2 · skill `add-feature-module` (refine with real file examples from this phase) · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-08-engagement-features.md.
Read AGENTS.md, specs.md §5, §7.2 (Engagement), and skill add-feature-module. Build each feature as an independent module.
```

## Implementation notes

_(implementer fills in)_
