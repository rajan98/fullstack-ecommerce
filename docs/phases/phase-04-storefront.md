# Phase 04 — Storefront Catalog, Search & SEO

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| not-started | 03 | `implement-phase` | §8 (Storefront), §13, §14 |

## Goal

Customer-facing browsing: home, product listing with filters, category pages, product detail page with variant picker, Postgres full-text search with suggestions, and complete SEO (metadata, sitemap, robots, JSON-LD). Fast, cached, mobile-first.

## Scope

**In:** home, `/products`, `/categories/[...slug]`, `/products/[slug]`, `/search`, search suggest API, SEO, caching, loading/empty states.
**Out:** add-to-cart behavior (P05 — render the button disabled with "Coming soon" or wire in P05), reviews (P08), banners (P09; use config hero until then).

## Tasks

### 04.1 Catalog read services (`catalog/service.ts`, cached with tags)
- `listStorefrontProducts({ categoryIds?, q?, minPrice?, maxPrice?, inStock?, options?: Record<string,string[]>, sort: 'newest'|'price_asc'|'price_desc'|'popular'|'relevance', page, pageSize })` → `Paginated<ProductCard>`. Only `status='active'`. Price filters/sorts use min variant price (subquery/lateral). Options filter via `option_values @>`.
- `getFacets(scope)` → available option values + price range for current category/search.
- `getProductBySlug(slug)` → product + variants + images + category breadcrumb.
- `getRelatedProducts(productId)` (same category, exclude self, 8).
- `getFeaturedProducts`, `getNewArrivals`, `getBestSellers` (fallback to newest until orders exist), `getCategoryBySlugPath(slugs)`, `getCategoryTree()`.
- `ProductCard` DTO: id, slug, name, image url, min price, compare-at, in-stock, ratingAvg/count.

### 04.2 Shared storefront components (`src/components/shared/`)
`ProductCard`, `ProductGrid`, `Price`, `Breadcrumbs`, `Pagination` (URL), `SortSelect`, `FilterSidebar` (desktop sidebar, mobile Sheet; checkboxes for options, price range, in-stock; all URL-driven), `EmptyState`, skeletons.

### 04.3 Pages
- **Home** `(shop)/page.tsx`: hero (config tagline + CTA; banners slot `<FeatureGate flag="banners">` placeholder), featured categories grid, Featured, New arrivals, Best sellers rows.
- **PLP** `/products` and `/categories/[...slug]` (shared `ProductListing` server component; category page shows description + subcategory chips).
- **PDP** `/products/[slug]`: `Gallery` (thumbnails, zoom on desktop, swipe on mobile), title, `Price`, `VariantPicker` (client; disables combos with no variant or stock 0 unless backorder; updates URL `?variant=` and image), stock label, quantity stepper, Add to cart button (stub), description (markdown via `react-markdown` + `rehype-sanitize`), related products. `notFound()` if not active.
- **Search** `/search?q=`: `websearch_to_tsquery('simple', q)` ranked by `ts_rank`; fallback `ILIKE` on name when FTS returns 0; uses same listing UI.
- **Header search**: input with debounced (250ms) suggestions from `/api/search/suggest?q=` (top 6: name, slug, image, price); Enter → `/search`. Route validates `q` (1–100 chars).

### 04.4 SEO
- `generateMetadata` on PLP/category/PDP/search (`noindex` for search & filtered/paginated beyond page 1 canonicalized to base).
- `src/app/sitemap.ts` (home, products, categories; CMS pages added in P09), `robots.ts` (disallow `/admin`, `/account`, `/checkout`, `/api`), `manifest.ts` from config.
- JSON-LD component (`src/components/shared/JsonLd.tsx`): `Organization` (root), `BreadcrumbList`, `Product` + `Offer` (price, currency, availability).
- Dynamic OG image for PDP optional (`opengraph-image.tsx`) else product's first image.

### 04.5 Performance
- Cache reads with tags from `cache-tags.ts`; confirm admin mutations from P03 revalidate them.
- `next/image` with correct `sizes`; first PDP image `priority`.
- `loading.tsx` skeletons for PLP/PDP.

## Files

Create: `src/app/(shop)/{products,products/[slug],categories/[...slug],search}/**`, `src/app/api/search/suggest/route.ts`, `src/app/{sitemap,robots,manifest}.ts`, storefront components in `src/components/shared/` and `src/modules/catalog/components/storefront/`, tests.
Modify: `catalog/service.ts`, `Header.tsx` (search), home page.

## Acceptance criteria

- [ ] Only active products appear; archived/draft 404 on PDP.
- [ ] Filters, sort, pagination all reflected in URL and work together; back button restores state.
- [ ] Variant picker selects the correct variant, price and image; unavailable combos disabled.
- [ ] Search "red shirt" returns relevant ranked results; suggestions appear in header.
- [ ] `sitemap.xml`, `robots.txt`, JSON-LD validate (Rich Results test style).
- [ ] Editing a product in admin reflects on storefront immediately (tag revalidation).
- [ ] Mobile layout: 2-col grid, filter Sheet, usable gallery.
- [ ] Lighthouse (local prod build) ≥ 90 performance/SEO/a11y on home, PLP, PDP.

## Tests

Service tests for filters/sort/pagination and search ranking (with seed data); `VariantPicker` logic unit test (pure `resolveVariant(options, selection)` helper); suggest route input validation.

## Docs to update

AGENTS.md §2, §9 · specs.md §8, §14 if changed · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-04-storefront.md.
Read AGENTS.md, specs.md §8 (Storefront), §13, §14. Reuse admin service patterns from Phase 03.
```

## Implementation notes

_(implementer fills in)_
