# Phase 04 — Storefront Catalog, Search & SEO

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| not-started | 03 | `implement-phase`, `shared-code` | §6.4 (manual adapter), §8 (Storefront), §13, §14, §19 |

## Goal

Customer-facing fashion browsing: home, product listing with fashion filters (gender, size, color, brand, price, discount), category pages, PDP with color swatches + size selector + size guide + pincode delivery check, Postgres full-text search with suggestions, and complete SEO. Fast, cached, mobile-first.

## Scope

**In:** home, `/products`, `/categories/[...slug]`, `/products/[slug]`, `/search`, search suggest API, shipping port + `manual` adapter (serviceability only), pincode API, SEO, caching, loading/empty states.
**Out:** add-to-cart behavior (P05 — render the button disabled or wire in P05), reviews (P09), banners (P10; use config hero until then), Shiprocket (P08).

## Tasks

### 04.1 Catalog read services (`catalog/service.ts`, cached with tags)
- `listStorefrontProducts({ categoryIds?, q?, gender?, productType?, brands?, sizes?, colors?, minPrice?, maxPrice?, minDiscount?, inStock?, sort: 'newest'|'price_asc'|'price_desc'|'discount'|'popular'|'relevance', page, pageSize })` → `Paginated<ProductCard>`. Only `status='active'`. Price filters/sorts use min variant price (subquery/lateral); discount % from MRP. Size/color filters match variants **in stock** via `option_values @>`.
- `getFacets(scope)` → available sizes (ordered as in config), colors (with swatches), brands, genders, price range, discount buckets (10/20/30/40/50%+) for current category/search.
- `getProductBySlug(slug)` → product + variants + images (grouped by color) + size chart + category breadcrumb.
- `getRelatedProducts(productId)` (same category & gender, exclude self, 8).
- `getFeaturedProducts`, `getNewArrivals`, `getBestSellers` (fallback to newest until orders exist), `getCategoryBySlugPath(slugs)`, `getCategoryTree()`.
- `ProductCard` DTO: id, slug, name, brand, primary + hover image url, min price, MRP, % off, color swatches (max 5), in-stock, ratingAvg/count.

### 04.2 Shared storefront components (`src/components/shared/storefront/`, register in specs §19)
`ProductCard`, `ProductGrid`, `Price` (price, MRP strike, % off, "Inclusive of all taxes" when `tax.pricesIncludeTax`), `ColorSwatches`, `SizeSelector`, `SizeGuideDialog`, `PincodeChecker`, `Breadcrumbs`, `Pagination` (URL), `SortSelect`, `FilterSidebar` (desktop sidebar, mobile Sheet; size chips, color swatches, brand/gender checkboxes, price range, discount, in-stock; all URL-driven via `useUrlState`), `EmptyState`, skeletons. Hooks `useDebounce`, `useUrlState` in `src/hooks/`.

### 04.3 Shipping port + manual adapter (serviceability only)
- `src/core/ports/shipping.ts` per specs §6.4; `src/adapters/shipping/{index,manual}.ts` — implement `checkServiceability` (valid PIN + country) and `getRates` (flat methods) now; remaining methods in P07.
- `/api/shipping/serviceability?pincode=` → `{ serviceable, codAvailable, etaText }` ("Delivery by Fri, 3 Jan" computed in IST from `etaDays` or method label). Validates PIN with `pincodeSchema`.

### 04.4 Pages
- **Home** `(shop)/page.tsx`: hero (config tagline + CTA; banners slot `<FeatureGate flag="banners">` placeholder), shop-by-gender tiles (Men/Women/Kids), featured categories grid, Featured, New arrivals, Best sellers rows.
- **PLP** `/products` and `/categories/[...slug]` (shared `ProductListing` server component; category page shows description + subcategory chips).
- **PDP** `/products/[slug]`: `Gallery` (images of selected color; thumbnails, zoom on desktop, swipe on mobile), brand + title, `Price`, `ColorSwatches` (switch updates gallery + URL `?color=`), `SizeSelector` (`availableSizesForColor` from `catalog/variants.ts`; out-of-stock sizes struck through; "Only N left" ≤ low-stock threshold), "Size guide" → `SizeGuideDialog`, `PincodeChecker` (if `shipping.pincodeCheck`; remembers PIN in localStorage), quantity stepper, Add to cart (stub; requires size selection), product details accordion (description markdown via `react-markdown` + `rehype-sanitize`, attributes table, care), "Sold by `legal.businessName`" + country of origin, returns policy snippet (if `returns` enabled: "7-day easy returns & size exchange"), related products. `notFound()` if not active.
- **Search** `/search?q=`: `websearch_to_tsquery('simple', q)` ranked by `ts_rank`; fallback `ILIKE` on name/brand when FTS returns 0; uses same listing UI.
- **Header search**: input with debounced (250ms) suggestions from `/api/search/suggest?q=` (top 6: name, slug, image, price); Enter → `/search`. Route validates `q` (1–100 chars).

### 04.5 SEO
- `generateMetadata` on PLP/category/PDP/search (`noindex` for search & filtered/paginated beyond page 1 canonicalized to base).
- `src/app/sitemap.ts` (home, products, categories; CMS pages added in P10), `robots.ts` (disallow `/admin`, `/account`, `/checkout`, `/api`), `manifest.ts` from config.
- JSON-LD component (`src/components/shared/storefront/JsonLd.tsx`): `Organization` (root), `BreadcrumbList`, `ProductGroup`/`Product` + `Offer` (INR price, availability, `color`, `size`, `brand`).
- Dynamic OG image for PDP optional (`opengraph-image.tsx`) else product's first image.

### 04.6 Performance
- Cache reads with tags from `cache-tags.ts`; confirm admin mutations from P03 revalidate them.
- `next/image` with correct `sizes`; first PDP image `priority`.
- `loading.tsx` skeletons for PLP/PDP.

## Files

Create: `src/app/(shop)/{products,products/[slug],categories/[...slug],search}/**`, `src/app/api/search/suggest/route.ts`, `src/app/api/shipping/serviceability/route.ts`, `src/core/ports/shipping.ts`, `src/adapters/shipping/{index,manual}.ts`, `src/app/{sitemap,robots,manifest}.ts`, `src/components/shared/storefront/*`, `src/hooks/{useDebounce,useUrlState}.ts`, `src/modules/catalog/components/storefront/*`, tests.
Modify: `catalog/service.ts`, `Header.tsx` (search), home page.

## Acceptance criteria

- [ ] Only active products appear; archived/draft 404 on PDP.
- [ ] Filters (gender, size, color, brand, price, discount, in-stock), sort, pagination all reflected in URL and work together; back button restores state.
- [ ] Selecting a color swaps the gallery; sizes out of stock for that color are disabled; correct variant price/MRP/% off shown.
- [ ] Size guide opens the product's (or category's) size chart.
- [ ] Pincode checker validates PIN and shows delivery estimate in IST via the manual adapter.
- [ ] Prices show `₹` with Indian grouping and "Inclusive of all taxes".
- [ ] Search "navy shirt" returns relevant ranked results; suggestions appear in header.
- [ ] `sitemap.xml`, `robots.txt`, JSON-LD validate (Rich Results test style).
- [ ] Editing a product in admin reflects on storefront immediately (tag revalidation).
- [ ] Mobile layout: 2-col grid, filter Sheet, usable gallery.
- [ ] Lighthouse (local prod build) ≥ 90 performance/SEO/a11y on home, PLP, PDP.

## Tests

Service tests for filters (size/color in-stock matching, discount)/sort/pagination and search ranking (with seed data); `availableSizesForColor`/`resolveVariant` unit tests; serviceability + suggest route input validation; shipping contract suite (manual: serviceability/rates).

## Docs to update

AGENTS.md §2, §9 · specs.md §6.4, §8, §14, §19 · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-04-storefront.md.
Read AGENTS.md, specs.md §6.4, §8 (Storefront), §13, §14, §19. Reuse shared components/hooks from §19; add new shared ones there.
```

## Implementation notes

_(implementer fills in)_
