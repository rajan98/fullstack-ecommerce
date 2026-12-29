# Storefront (Phase 04)

Public catalog: home, listing and category pages with URL filters, product page, search, delivery check and SEO.

## Where things are

| Path | Purpose |
|------|---------|
| `src/app/(shop)/{page,products,products/[slug],categories/[...slug],search}` | Pages |
| `src/modules/catalog/storefront.ts` | All public reads (active products only, never cost price) |
| `src/modules/catalog/storefront-cache.ts` | `'use cache'` wrappers with tags — pages call these |
| `src/modules/catalog/storefront-filters.ts` | URL ⇄ filters (`gender, type, size, color, brand, min, max, discount, stock, sort, page, q`) |
| `src/modules/catalog/search.ts` | Text → prefix `tsquery` (strips "'s", also matches singulars) |
| `src/modules/catalog/components/storefront/` | `ProductListing`, `ProductDetails` (client), `Gallery`, `ProductInfo`, `HeaderSearch`, `CategoryChips`, `seo.ts` |
| `src/components/shared/storefront/` | Cards, grid, price, swatches, size selector, filters, sort, breadcrumbs, JSON-LD (specs §19) |
| `src/core/ports/shipping.ts`, `src/adapters/shipping/` | `getShipping()` — manual: serviceability + config rates |
| `src/app/api/{search/suggest,shipping/serviceability}` | JSON for header search and PIN check |
| `src/app/{sitemap,robots,manifest}.ts` | SEO files |

## How to

**Add a filter** → parse it in `storefront-filters.ts` (and `isFiltered`) → condition in `storefront.ts` `filterCondition` → facet in `getFacets` → group in `ProductListing` `filterGroups`.

**Show products somewhere** → add a function in `storefront.ts` (build on `productRow`), a cached wrapper in `storefront-cache.ts`, render with `ProductGrid`.

**Cache a new read** → wrap in `storefront-cache.ts` with `cacheCatalog()`. Any change that affects the storefront must expire `tags.catalog` (admin actions do). **P06 orders must expire it when stock changes.**

## Rules

| Rule | Why |
|------|-----|
| Call cached reads only at request time (after `params`/`searchParams` or `await connection()`) | CI/builds have no database |
| Size + color filters must match the same in-stock variant | Otherwise results can't be bought |
| "Men"/"Women" include unisex | Shoppers expect unisex shoes |
| Card price = cheapest variant (highest MRP on ties); discount rounds down | Matches `percentOff` |
| Stock sent to the browser is capped (`max(10, lowStockThreshold+1)`) | Doesn't reveal inventory |
| Hidden categories hide their subcategories; their products stay listed elsewhere | Status controls products |
| Best sellers shows only once there are sales | No duplicate "New arrivals" row |

## Gotchas

- Missing/archived products render "Page not found" with `noindex` but HTTP 200 (streaming with Cache Components).
- Metadata for request-time pages streams into `<body>`; fine for Google, Lighthouse flags the description (SEO 92).
- Page `description: undefined` replaces the site description — omit the key instead.
- ₹ is drawn with a system font (`Rupee` `@font-face` in `globals.css`) to avoid downloading `latin-ext`.
- `next/font/google` `subsets` only controls preloading; every subset is still declared.
- `experimental.inlineCss` is on (small Tailwind CSS, no render-blocking request).
- `search_vector` includes color/size values and gender (migration `0003`); search uses the `simple` dictionary. Category names are not searched.
- Production start needs `CRON_SECRET` (env rule), also for local `pnpm start`.
- Lighthouse (local prod, P04): desktop 99–100, mobile 83–89; further mobile gains need less client JS (P12).
- Scripts/seeds don't expire caches; restart or wait (`cacheLife('hours')`).
