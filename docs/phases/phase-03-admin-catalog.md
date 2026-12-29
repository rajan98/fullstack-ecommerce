# Phase 03 — Admin Panel & Catalog Management

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| not-started | 02 | `implement-phase`, `admin-crud` | §7.2 (Catalog), §8 (Admin), §13, §14 |

## Goal

Build the admin shell and reusable admin building blocks, then full catalog management: categories, products with options/variants, images (through the storage adapter), and inventory adjustments.

## Scope

**In:** admin layout + nav from registry, reusable DataTable/forms/uploader, categories CRUD, products CRUD + variants + images, inventory page, cache revalidation.
**Out:** dashboard KPIs (P10), CSV import/export (P10), audit log (P10), orders (P07).

## Tasks

### 03.1 Admin shell
- `src/app/admin/layout.tsx`: `requireRole(['staff','admin'])`; `AdminShell` with sidebar from `getAdminNav(user.role)` (icons by name from lucide), topbar (store name, "View store" link, user menu), mobile Sheet sidebar.
- `/admin` placeholder dashboard (cards: products count, low-stock count).
- `src/modules/catalog/module.ts` manifest: adminNav Products, Categories, Inventory (roles staff+admin). Register in `registry.ts`.

### 03.2 Reusable admin components (`src/components/shared/admin/`)
- `PageHeader` (title, description, actions slot).
- `DataTable` — server-driven: reads `?q=&page=&pageSize=&sort=&dir=` via a `parseListParams(searchParams, allowedSorts)` helper (Zod); column defs; search box, sortable headers, pagination, row actions, bulk selection, empty state. No client-side data fetching.
- `FormSection`, `SubmitButton` (pending state), `ConfirmDialog`, `StatusBadge`.
- `ImageUploader` — multiple files, previews, drag to reorder, alt text input (required), remove; calls `uploadImage` action → returns `{ key, url }`.
- `useActionForm(action, schema)` hook: RHF + zodResolver, maps `fieldErrors`, toasts on result.

### 03.3 Categories
- `catalog/service.ts`: `listCategories(params)`, `getCategoryTree()`, `getCategory(id)`, `createCategory`, `updateCategory`, `deleteCategory` (block if has products or children → `ConflictError`), `reorderCategories`.
- Slug auto from name (editable), unique check. Parent selector prevents cycles.
- Pages: `/admin/categories` (tree list with indent), `/new`, `/[id]`.

### 03.4 Products
- Service: `listProducts(params & {status, categoryId})`, `getProductForAdmin(id)` (with variants, images), `createProduct`, `updateProduct`, `archiveProduct`, `deleteProduct` (only if never ordered → otherwise archive), `duplicateProduct`.
- Form sections: Basics (name, slug, short description, description markdown with preview, category, brand, tags), Media (ImageUploader), Pricing (for single-variant products: price, compare-at, cost), Options & Variants, Inventory (SKU, stock), SEO (title, description with char counters), Status & featured.
- **Variants:** options editor (name + values chips, max 3 options). "Generate variants" builds the cartesian product, preserving existing variants by `option_values` match; variant table with SKU, price, compare-at, stock, default radio. No options → single default variant (`title='Default'`).
- Writes in one transaction; initial stock writes an `inventory_movements` row (`initial`).
- Images: `uploadImage` action (`auth: ['staff','admin']`) → `processImageUpload` → `getStorage().upload()` → key. Removing an image deletes from storage after DB commit.
- Revalidate `tags.catalog`, `tags.product(id)`, `tags.category(id)` after mutations (`src/lib/cache-tags.ts`).

### 03.5 Inventory
- `/admin/inventory`: variants table (product, variant, SKU, stock, low-stock badge if ≤ `config.commerce.inventory.lowStockThreshold`), filter low/out of stock, inline "Adjust" dialog (delta + reason + note) → `adjustStock` writes movement + updates stock atomically.
- Movement history drawer per variant.

## Files

Create: `src/app/admin/{layout,page}.tsx`, `src/app/admin/{categories,products,inventory}/**`, `src/components/layout/AdminShell.tsx`, `src/components/shared/admin/*`, `src/lib/{cache-tags,list-params}.ts`, `src/modules/catalog/{module,service,actions,schemas}.ts`, `src/modules/catalog/components/admin/*`, `src/hooks/useActionForm.ts`, tests.

## Acceptance criteria

- [ ] Customers get 403 on `/admin`; staff and admin can access catalog pages.
- [ ] Create category tree (with image) and products with and without variants; edit, archive, delete rules enforced.
- [ ] Generating variants for Size(S,M,L) × Color(Red,Blue) creates 6 variants; re-generating after adding a value keeps existing ones.
- [ ] Images upload to the active storage provider, reorder, alt text required; DB stores keys only.
- [ ] Stock adjustments create movements; low-stock filter works.
- [ ] DataTable search/sort/pagination are URL-driven (shareable).
- [ ] Every action uses `defineAction` with `auth: ['staff','admin']`.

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

_(implementer fills in)_
