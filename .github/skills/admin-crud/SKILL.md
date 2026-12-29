---
name: admin-crud
description: "Build ShopNest admin panel pages: list (DataTable with URL search/sort/pagination), create/edit forms (react-hook-form + Zod), delete/archive with confirm, image upload, admin navigation and role checks. Use when: adding an admin resource page, admin form, admin table, or admin action."
---

# Admin CRUD Pages

Spec: `specs.md` §8 (admin routes), §9 (actions), §10 (roles), §13 (admin components), §19 (shared components — use `DataTable`, `PageHeader`, form kit, `MoneyInput`, `DateRangePicker`; never re-implement). Reference implementation after Phase 03: `src/app/admin/products/`, `src/modules/catalog/`.

## File layout for resource `<things>` in module `<m>`
```
src/app/admin/<things>/page.tsx            list (server component, DataTable columns inline)
src/app/admin/<things>/new/page.tsx        create (renders <ThingEditor />)
src/app/admin/<things>/[id]/page.tsx       edit (renders <ThingEditor id={…} />)
src/modules/<m>/schemas.ts                 thingInputSchema (Zod) — shared by form + action
src/modules/<m>/service.ts                 listThings(params), getThing(id), create/update/deleteThing
src/modules/<m>/actions.ts                 createThing/updateThing/deleteThing via defineAction
src/modules/<m>/components/admin/ThingEditor.tsx    server: requireStaff, load, .catch(orNotFound)
src/modules/<m>/components/admin/ThingForm.tsx      'use client'
```
More detail and rules: `docs/specs/admin-and-catalog.md`.

## List page
```tsx
export default function Page({ searchParams }: PageProps<'/admin/things'>) {
  return (
    <>
      <PageHeader title="Things" actions={<Button asChild><Link href="/admin/things/new">New</Link></Button>} />
      <Suspense fallback={<AdminSkeleton />}>
        <ThingTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ThingTable({ searchParams }: Pick<PageProps<'/admin/things'>, 'searchParams'>) {
  await requireStaff(); // every data component: layouts don't re-run on navigation
  const params = parseListParams(await searchParams, { sorts: ['name', 'createdAt'] });
  const data = await listThings(params); // service: paginate() + contains()
  return (
    <DataTable basePath="/admin/things" data={data} params={params} rowId={(t) => t.id}
      columns={[{ header: 'Name', sortKey: 'name', cell: (t) => t.name }]} />
  );
}
```
All list state lives in the URL. No client fetching.

## Form
- `useActionForm({ schema, defaultValues, action })` (`src/hooks/`) → RHF + Zod, field errors, toasts. Fields: `components/shared/forms/*` (see `docs/specs/auth-and-accounts.md`).
- Group fields with `FormSection`; `SubmitButton` (`shared/forms`) shows pending state.
- Images: `ImageUploader` → stores **keys**; alt text required.
- Edit and create share the same form component (`defaultValues` differ).

## Actions
```ts
export const updateThing = defineAction(
  {
    schema: thingUpdateSchema,
    auth: ['staff', 'admin'],
    audit: { action: 'thing.update', entityType: 'thing' },
  },
  async ({ id, ...input }) => {
    await service.updateThing(id, input);
    updateTag(tags.thing(id)); // also refreshes the current admin page
    return { id };
  },
);
```
- Roles: staff+admin for operational data; admin-only for customers, roles, coupons, refunds, settings (`specs.md` §10).
- Deletion: `ConfirmDialog` (`components/shared/`); prefer archive when the entity is referenced by orders.
- `audit` is required on every staff/admin action (type error otherwise); `audit: false` only when nothing changes. See `docs/specs/reports.md`.

## Navigation
Add `{ label, href, icon, roles }` to the module manifest `adminNav` in `src/modules/<m>/module.ts` and the icon to `components/layout/SideNav.tsx`. Never edit the sidebar links directly.

## Checklist
- [ ] `<Suspense fallback={<AdminSkeleton />}>` around data, empty state, error toast
- [ ] `requireStaff()` in every admin data component **and** staff auth on every action
- [ ] "New" forms reset after create (Next keeps pages mounted)
- [ ] Cache tags expired for storefront-visible data
- [ ] Service tests for business rules
