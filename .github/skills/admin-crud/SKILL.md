---
name: admin-crud
description: "Build ShopNest admin panel pages: list (DataTable with URL search/sort/pagination), create/edit forms (react-hook-form + Zod), delete/archive with confirm, image upload, admin navigation and role checks. Use when: adding an admin resource page, admin form, admin table, or admin action."
---

# Admin CRUD Pages

Spec: `specs.md` §8 (admin routes), §9 (actions), §10 (roles), §13 (admin components), §19 (shared components — use `DataTable`, `PageHeader`, form kit, `MoneyInput`, `DateRangePicker`; never re-implement). Reference implementation after Phase 03: `src/app/admin/products/`, `src/modules/catalog/`.

## File layout for resource `<things>` in module `<m>`
```
src/app/admin/<things>/page.tsx            list (server component)
src/app/admin/<things>/new/page.tsx        create (renders <ThingForm />)
src/app/admin/<things>/[id]/page.tsx       edit (loads via service, notFound() if missing)
src/modules/<m>/schemas.ts                 thingInputSchema (Zod) — shared by form + action
src/modules/<m>/service.ts                 listThings(params), getThing(id), create/update/deleteThing
src/modules/<m>/actions.ts                 createThing/updateThing/deleteThing via defineAction
src/modules/<m>/components/admin/ThingForm.tsx      'use client'
src/modules/<m>/components/admin/thing-columns.tsx  DataTable column defs
```

## List page
```tsx
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const params = parseListParams(await searchParams, { sorts: ['name', 'createdAt'] });
  const data = await thingsService.listThings(params);
  return (<>
    <PageHeader title="Things" actions={<Button asChild><Link href="/admin/things/new">New</Link></Button>} />
    <DataTable columns={thingColumns} data={data} searchPlaceholder="Search things…" />
  </>);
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
  { schema: thingInputSchema.extend({ id: z.string().uuid() }), auth: ['staff', 'admin'], audit: { action: 'thing.update', entityType: 'thing' } },
  async (input, { user }) => { const t = await thingsService.updateThing(input); revalidateTag(tags.thing(t.id)); return { id: t.id }; },
);
```
- Roles: staff+admin for operational data; admin-only for customers, roles, coupons, refunds, settings (`specs.md` §10).
- Deletion: `ConfirmDialog` (`components/shared/`); prefer archive when the entity is referenced by orders.
- `audit` option exists from Phase 11 — add it to every admin mutation once available.

## Navigation
Add `{ label, href, icon, roles }` to the module manifest `adminNav` in `src/modules/<m>/module.ts`. Never edit the sidebar directly.

## Checklist
- [ ] Loading (`loading.tsx` skeleton), empty state, error toast
- [ ] Server-side role check in action (layout check alone is not enough)
- [ ] Cache tags revalidated for storefront-visible data
- [ ] Service tests for business rules
