# Admin & Catalog (Phase 03)

Admin panel (`/admin`, staff + admin) with dashboard, products (Color × Size variants), categories, size charts and inventory, plus the reusable admin UI kit.

## Where things are

| Path | Purpose |
|------|---------|
| `src/app/admin/layout.tsx` | `requireStaff` + `AdminShell` (nav from module manifests) |
| `src/app/admin/{products,categories,size-charts,inventory}/` | Pages; list pages read URL params |
| `src/modules/admin/module.ts`, `src/modules/catalog/module.ts` | Admin navigation |
| `src/modules/catalog/service.ts` | All catalog reads and writes (server only) |
| `src/modules/catalog/actions.ts` | Server actions (staff/admin), image upload, cache expiry |
| `src/modules/catalog/schemas.ts` | Zod schemas shared by forms and actions |
| `src/modules/catalog/variants.ts` | Pure variant generation/SKU/size helpers (PDP reuses in P04) |
| `src/modules/catalog/category-tree.ts` | Tree order, descendants, cycle check |
| `src/modules/catalog/components/admin/` | `ProductEditor` (loads) → `ProductForm` → `OptionValuesEditor`, `VariantEditor`, `DescriptionField`; same Editor/Form split for categories; `SizeChartForm` + `SizeChartEditor`; row actions; `InventoryControls` |
| `src/components/shared/admin/` | `PageHeader`, `DataTable`, `FormSection`, `StatusBadge`, `KpiCard`, `ImageUploader`, `AdminSkeleton`, `FilterSelect`, selection helpers |
| `src/components/layout/{AdminShell,AdminMobileNav,SideNav}.tsx` | Shell and sidebar (`SideNav` is also used by `/account`) |
| `src/lib/{list-params,db-helpers,cache-tags}.ts` | URL list state, pagination/search/unique errors, cache tags |

## How to

**Add an admin list page** — copy `app/admin/size-charts/page.tsx`:

```tsx
<PageHeader title="Things" />                         {/* static */}
<Suspense fallback={<AdminSkeleton />}><Table searchParams={searchParams} /></Suspense>

async function Table(…) {
  await requireStaff();                               // every data component
  const params = parseListParams(await searchParams, { sorts: ['name', 'createdAt'] });
  const data = await listThings(params);              // uses paginate() + contains()
  return <DataTable basePath="/admin/things" data={data} params={params} rowId={…} columns={[…]} />;
}
```

Filters: pass `filters` + `filterValues` (validate the values yourself). Bulk actions: pass `bulkActions` containing a client button that uses `useSelection()`.

**Add an edit page** — validate the id (`uuidSchema`), load with `.catch(orNotFound)`, pass form values to a client form keyed by id (or `updatedAt` when the server assigns new ids, like variants).

**Add a form field to products** — `schemas.ts` (field + type) → `service.ts` `productRow` → `ProductEditor` (`EMPTY_PRODUCT` and `formValues`) → `ProductForm`.

## Rules the service enforces

| Rule | Where |
|------|-------|
| Stock of existing variants changes only through `adjustStock` (history) — product updates ignore it | `updateProduct` |
| A product form loaded before a newer save (or archive) is rejected (`version` = `updatedAt`) | `updateProduct` |
| "Sold" = a `sale`/`cancel`/`return` movement **with a `reference`** (order id). Sold variants can't be removed; sold products can't be deleted (archive) | `soldVariantIds` |
| Stock never below 0 unless `commerce.inventory.allowBackorder` | `adjustStock` |
| Categories with products or children can't be deleted; no cycles | `deleteCategory`, `updateCategory` |
| Size charts in use can't be deleted | `deleteSizeChart` |
| Storage files are deleted only when no product, category or chart references them | `deleteUnusedImages` |
| Duplicate = draft, no stock, `-copy` slug, `-COPY` SKUs, same image files | `duplicateProduct` |

P06/P07 order code must write movements with `reference` set, or sold items could be deleted.

## Gotchas

- Admin pages must call `requireStaff()` themselves: layouts don't re-run on navigation.
- Next keeps previous pages mounted (hidden). Reset "new" forms after create, and use `useId()` for element ids referenced by `list=`/`htmlFor` outside the form kit.
- Untouched optional inputs submit `undefined`; use `.prefault('')` in schemas for record values.
- Actions use `updateTag` (expires the tag and refreshes the current page).
- Image uploads go through a server action: `next.config.ts` raises `serverActions.bodySizeLimit` to 6 MB (files are capped at 5 MB, checked in the browser too because Next rejects larger bodies before the action runs).
- The product form shows saved stock from a fresh server prop (`savedStock`), not from form state.
- `useAutoSlug(..., enabled)` — only for new records; renaming never changes a saved URL.
- Category `productType`/`sizeChartId` prefill **new** products only. Databases seeded before P03 have no category defaults (set them in the UI, or `pnpm db:reset --seed`).
- GST preview in the product form waits for the tax engine (P06); the form shows class + HSN only.
