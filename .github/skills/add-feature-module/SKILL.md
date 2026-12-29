---
name: add-feature-module
description: "Create or modify a toggleable ShopNest feature module (wishlist, reviews, coupons, newsletter, banners, CMS, analytics, or a new one). Use when: adding a new optional feature, gating UI/routes/actions behind a feature flag, registering admin or account navigation, or checking that disabling a feature has no side effects."
---

# Add a Feature Module

Spec: `specs.md` §2.2 (rules), §5 (modules & flags), §19 (shared code). Real examples (see `docs/specs/engagement.md`): `src/modules/back-in-stock/` (smallest), `wishlist/` (per-user UI on cached cards), `reviews/` (admin page, moderation, cache), `recently-viewed/` (client only), `returns/`.

## Steps
1. **Flag** — `src/config/schema.ts`: add `features.<flag>: z.boolean().default(false)`; optional settings under `featureOptions.<flag>` with defaults. Set value in `site.config.ts`.
2. **DB (if needed)** — follow skill `db-schema-change`. Tables are always migrated, even when the flag is off.
3. **Module folder** `src/modules/<name>/` (UI built from shared components in specs §19 — skill `shared-code`):
   ```
   module.ts     manifest { id, feature: '<flag>', adminNav?, accountNav? }
   service.ts    import 'server-only'; business logic + reads
   actions.ts    'use server'; every export = defineAction({ schema, auth, feature: '<flag>' }, handler)
   schemas.ts    Zod input schemas (shared with forms)
   components/   UI (storefront/ and admin/ subfolders if both)
   service.test.ts
   ```
4. **Register** — add the manifest to `modules` in `src/modules/registry.ts`. Nav appears automatically and hides when disabled.
5. **Routes** — in each page/layout of the feature: `requireFeature('<flag>')` first line. Admin pages also `requireRole(...)` (admin layout already does staff check).
6. **UI in shared places** (ProductCard, PDP, Header, Footer, checkout): wrap with `<FeatureGate flag="<flag>">` or `isEnabled('<flag>') &&`.
7. **Core integration** — core modules may call this module's service only inside `if (isEnabled('<flag>'))`. The module must never be required for core flows to work.
8. **Cache** — add tag builders to `src/lib/cache-tags.ts` if the feature has cached reads; revalidate in actions.
9. **Tests** — service tests + extend `tests/features-off.test.ts` so the app still works with the flag off.
10. **Docs** — `specs.md` §2.3 module table, §5 (if pattern changed), §7.2 tables, §8 routes; AGENTS.md changelog.

## Checklist (flag OFF must mean)
- [ ] No nav item, no button, no section rendered
- [ ] Routes return 404
- [ ] Actions return `{ ok:false, error:'Feature disabled' }`
- [ ] Sitemap/JSON-LD omit its data
- [ ] Build and flags-off test pass
