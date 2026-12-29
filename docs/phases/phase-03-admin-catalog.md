# Phase 03 — Admin Panel & Catalog Management

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| done | 02 | `implement-phase`, `admin-crud`, `shared-code` | §3 (`catalog`, `tax`), §7.2 (Catalog), §8 (Admin), §13, §14, §19 |

## Goal

Build the admin shell and reusable admin building blocks, then full **fashion** catalog management: categories, size charts, products driven by product types (apparel/footwear/accessories) with Color × Size variants, color-tagged images, GST tax class/HSN, MRP, and inventory adjustments.

## Scope

**In:** admin layout + nav from registry, reusable DataTable/forms/uploader, categories CRUD, size charts CRUD, products CRUD + variant matrix + images, inventory page, cache revalidation.
**Out:** dashboard KPIs (P11), CSV import/export (P11), audit log (P11), orders (P07).

## Tasks

### 03.1 Admin shell
- `src/app/admin/layout.tsx`: `requireRole(['staff','admin'])`; `AdminShell` with sidebar from `getAdminNav(user.role)` (icons by name from lucide), topbar (store name, "View store" link, user menu), mobile Sheet sidebar.
- `/admin` placeholder dashboard (cards: products count, low-stock count).
- `src/modules/catalog/module.ts` manifest: adminNav Products, Categories, Size charts, Inventory (roles staff+admin). Register in `registry.ts`.

### 03.2 Reusable admin components (`src/components/shared/admin/`, register each in specs §19)
- `PageHeader` (title, description, actions slot).
- `DataTable` — server-driven: reads `?q=&page=&pageSize=&sort=&dir=` via a `parseListParams(searchParams, allowedSorts)` helper (Zod); column defs; search box, sortable headers, pagination, row actions, bulk selection, empty state. No client-side data fetching.
- `useActionForm` (exists since P02), `FormInput`/`FormSelect` etc. from `shared/forms` — do not rebuild.
- `FormSection`, `StatusBadge`; `SubmitButton` (`shared/forms`) and `ConfirmDialog` (`shared/`) already exist.
- `ImageUploader` — multiple files, previews, drag to reorder, alt text input (required), optional **color tag** select (from product's Color values), remove; calls `uploadImage` action → returns `{ key, url }`.
- `useActionForm(action, schema)` hook (`src/hooks/`): RHF + zodResolver, maps `fieldErrors`, toasts on result.
- `src/lib/db-helpers.ts`: `paginate(query, params)` used by every list service.

### 03.3 Categories & size charts
- `catalog/service.ts`: `listCategories(params)`, `getCategoryTree()`, `getCategory(id)`, `createCategory`, `updateCategory`, `deleteCategory` (block if has products or children → `ConflictError`), `reorderCategories`.
- Slug auto from name (editable), unique check. Parent selector prevents cycles. Category defaults: `product_type`, `size_chart_id` (prefill new products).
- Pages: `/admin/categories` (tree list with indent), `/new`, `/[id]`.
- **Size charts:** `/admin/size-charts` CRUD — name, product type, unit (in/cm), editable grid (add/remove columns & rows), optional image (how-to-measure), notes. Service `listSizeCharts`, `getSizeChart`, `create/update/deleteSizeChart` (block delete if referenced).

### 03.4 Products
- Service: `listProducts(params & {status, categoryId, productType, gender})`, `getProductForAdmin(id)` (with variants, images), `createProduct`, `updateProduct`, `archiveProduct`, `deleteProduct` (only if never ordered → otherwise archive), `duplicateProduct`.
- Form sections:
  - **Basics:** name, slug, product type (from `config.catalog.productTypes`), gender, category, brand, short description, description (markdown + preview), tags.
  - **Attributes:** dynamic fields from the product type's `attributes` list (text inputs with suggestions), stored in `attributes` jsonb.
  - **Media:** ImageUploader with color tags.
  - **Variants:** options default to `Color` (values with swatch — suggest from `config.catalog.colorSwatches`, allow custom hex) and `Size` (preset chips from the product type's `sizes`, reorderable, custom allowed). `VariantMatrix` component: grid Color rows × Size columns for stock, with per-row/bulk price, MRP, SKU pattern (`{SLUG}-{COLOR}-{SIZE}` auto, editable). Accessories/one-size → single default variant.
  - **Pricing & tax:** selling price, MRP (`compare_at_price`, must be ≥ price), cost; tax class (default from product type), HSN override, live preview "GST at this price: 5% (₹42.81 included)" using `modules/tax/engine.ts` once P06 lands — until then show tax class + HSN only.
  - **Fit & sizing:** size chart select (default from category), country of origin (default `legal.defaultCountryOfOrigin`).
  - **SEO**, **Status & featured**.
- Variant logic in `src/modules/catalog/variants.ts` (pure, shared): `generateVariants(options, existing)` preserves existing variants by `option_values` match; `resolveVariant`, `availableSizesForColor` (reused by PDP in P04).
- Writes in one transaction; initial stock writes an `inventory_movements` row (`initial`).
- Images: `uploadImage` action (`auth: ['staff','admin']`) → `processImageUpload` → `getStorage().upload()` → key. Removing an image deletes from storage after DB commit.
- Revalidate `tags.catalog`, `tags.product(id)`, `tags.category(id)`, `tags.sizeChart(id)` after mutations (`src/lib/cache-tags.ts`).

### 03.5 Inventory
- `/admin/inventory`: variants table (product, color, size, SKU, stock, low-stock badge if ≤ `config.commerce.inventory.lowStockThreshold`), filter low/out of stock, inline "Adjust" dialog (delta + reason + note) → `adjustStock` writes movement + updates stock atomically.
- Movement history drawer per variant.

## Files

Create: `src/app/admin/{layout,page}.tsx`, `src/app/admin/{categories,size-charts,products,inventory}/**`, `src/components/layout/AdminShell.tsx`, `src/components/shared/admin/*`, `src/lib/{cache-tags,list-params,db-helpers}.ts`, `src/modules/catalog/{module,service,actions,schemas,variants}.ts`, `src/modules/catalog/components/admin/*` (incl. `VariantMatrix`, `SizeChartEditor`, `AttributeFields`), `src/hooks/useActionForm.ts`, tests.

## Acceptance criteria

- [x] Customers get 403 on `/admin`; staff and admin can access catalog pages.
- [x] Create category tree (with image, default product type & size chart) and products of each product type; edit, archive, delete rules enforced.
- [x] Choosing product type "Footwear" pre-fills UK sizes and footwear attributes; "Clothing" pre-fills XS–3XL.
- [x] Color(Navy, Black) × Size(S, M, L) creates 6 variants in the matrix; adding XL keeps existing variants' stock/prices.
- [x] MRP < price is rejected; tax class/HSN saved; size chart attached and editable.
- [x] Images upload to the active storage provider, reorder, color-tag, alt text required; DB stores keys only.
- [x] Stock adjustments create movements; low-stock filter works.
- [x] DataTable search/sort/pagination are URL-driven (shareable).
- [x] Every action uses `defineAction` with `auth: ['staff','admin']`.

## Tests

Catalog service tests (slug uniqueness, category cycle prevention, variant generation merge, delete vs archive rule, stock adjust); `list-params` parser tests; schema tests.

## Docs to update

AGENTS.md §2, §4 (admin components location), §9 · specs.md §13 (admin components final names), §14 (tags) · skill `admin-crud` if pattern changed · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-03-admin-catalog.md.
Read AGENTS.md, specs.md §7.2 (Catalog), §8 (Admin), §13, §14, and skill admin-crud.
Build the reusable admin components first (03.2), then categories, products, inventory.
```

## Implementation notes

How-to and rules: [docs/specs/admin-and-catalog.md](../specs/admin-and-catalog.md).

- `VariantMatrix` + `AttributeFields` became `VariantEditor` (matrix + per-variant table) and a section of `ProductForm`; `useActionForm` kept its P02 signature.
- Existing variants' stock is read-only in the product form (D42); change it in Inventory.
- Product updates carry the loaded `updatedAt`; a stale form gets a conflict instead of overwriting or deleting newer variants.
- "Sold" (delete/remove protection) = movements with an order `reference` (D43). **P06/P07 must set `reference`.**
- Cache: actions use `updateTag`; storefront reads in P04 should use the tags in `lib/cache-tags.ts`.
- `serverActions.bodySizeLimit: '6mb'` for uploads (D44). New deps: `react-markdown`, `rehype-sanitize` (D46).
- Seed now gives categories a default product type (existing seeded DBs need the UI or a reset).
- `/account` sidebar moved to the shared `SideNav`.
- Follow-ups: GST preview after P06 tax engine; audit log in P11.
