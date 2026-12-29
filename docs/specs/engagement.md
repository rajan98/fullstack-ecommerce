# Engagement features (Phase 09)

Four optional modules: wishlist, reviews, recently viewed, back-in-stock. Each is switched off with its flag in `site.config.ts` (tables are always migrated).

## Where things are

| Module (`src/modules/…`) | Flag | Contents | Shown in |
|--------------------------|------|----------|----------|
| `wishlist/` | `wishlist` | `service` (toggle, list, move to cart), `actions`, `components/WishlistButton` (provider + heart), `HeaderWishlist`, `WishlistItemActions` | `ProductCard`, product page, header, `/wishlist`, account nav |
| `reviews/` | `reviews` (+ `featureOptions.reviews`) | `service` (eligibility, moderation, rating), `cache`, `actions`, `labels`, `components/storefront/{ReviewsSection,ReviewDialog,ReviewLinks}`, `admin/ReviewRowActions` | Product page, cards (stars), JSON-LD, `/admin/reviews`, account order page |
| `recently-viewed/` | `recentlyViewed` | `history` (localStorage), `actions` (cards by id), `components/RecentlyViewed` (`TrackView`) | Product page, home |
| `back-in-stock/` | `backInStock` | `service` (request, notify, counts), `actions`, `components/NotifyMe` | Sold-out sizes on the product page, inventory "Waiting" column |

Tables: `src/db/schema/engagement.ts`. Restock hook: `src/modules/catalog/restock.ts`. Flags-off test: `tests/features-off.test.ts`.

## Rules

| Rule | Where |
|------|-------|
| Wishlist ids are streamed once by `(shop)/layout.tsx` into `WishlistProvider`; cached cards stay shared | `WishlistButton.tsx` |
| Reviews: one per product and user; `requirePurchase` needs a delivered order; `autoApprove` skips moderation | `reviews/service.ts` |
| `products.rating_avg/count` are recalculated under a product row lock, without touching `updatedAt` (the product form uses it) | `recalculateProductRating` |
| Reviewer names are shortened ("Asha R.") | `publicName` |
| Back-in-stock requests are claimed (`notified_at`) before sending; a failed send is released for the next restock | `notifyRestocked` |
| Anything that raises stock must call `announceRestock(variantIds)` **after commit** (adjustments, cancellations, returns) | `catalog/restock.ts` |

## How to

- **Add a feature module:** skill `add-feature-module`; copy `back-in-stock/` (smallest complete one). Add it to `tests/features-off.test.ts`.
- **Add stock from a new path (e.g. CSV import):** call `announceRestock` after the transaction.
- **Show something under product cards:** `ProductGrid footer={(card) => …}`.

## Gotchas

- Review reads are cached with `tags.product(id)`; moderation expires it and `tags.catalog` (card stars).
- There's no account deletion yet. If added: recalculate ratings of the user's reviewed products (rows cascade).
- Back-in-stock emails are only sent for active products; requests for draft ones wait.
- The "Notify me" request is public; rate limiting arrives in Phase 12 (a honeypot field filters simple bots).
- Recently viewed is per browser (no database) and never shows the product on screen.
