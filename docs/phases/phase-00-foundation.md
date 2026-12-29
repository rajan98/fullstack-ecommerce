# Phase 00 — Foundation, Config & Design System

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| done | — | `implement-phase`, `site-config`, `shared-code` | §2, §3, §5, §13, §18.1–§18.2, §19 |

> What was built and how to extend it: [../specs/foundation.md](../specs/foundation.md)

## Goal

Create the Next.js project skeleton with tooling, the `site.config.ts` single-source-of-truth system (incl. India localization: INR, en-IN, IST), feature-flag helpers, the **shared toolkit** (money, IST dates, Indian states/PIN/mobile/GSTIN validators, shared Zod schemas), theme/design system, and the storefront shell — so that editing `site.config.ts` rebrands the whole app.

## Scope

**In:** project scaffold, tooling, folder skeleton, config + env validation, feature helpers, module registry skeleton, theme, fonts, base layouts, error pages, shared `lib/` toolkit (§19 Phase-00 rows), core error types, CI.
**Out:** database, auth, adapters (Phase 01+). Header search/cart/account are visual placeholders only.

## Tasks

### 00.1 Scaffold
- `pnpm create next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*"` (keep existing README.md, AGENTS.md, specs.md, docs/, .github/, and any existing `.env`).
- `.gitignore` must include `.env`, `.env.*` (except `.env.example`), `.storage/`, `.emails/`.
- Add `.nvmrc` (`22`), `"engines": { "node": ">=22" }`, `"packageManager"` field.
- `tsconfig.json`: `strict: true`, `noUncheckedIndexedAccess: true`.
- Install: `zod`, `server-only`, `clsx`, `tailwind-merge`, `lucide-react`, `next-themes`, `sonner`.

### 00.2 Tooling
- Prettier + `prettier-plugin-tailwindcss`; `.prettierrc`, `.prettierignore`.
- ESLint: Next defaults + `no-restricted-imports` rule blocking `@supabase/*`, `stripe`, `resend`, `razorpay`, `@google-cloud/*`, `@aws-sdk/*`, `nodemailer` everywhere **except** `src/adapters/**` (use `overrides`). Also block `@/db` imports from `src/components/**` and `src/hooks/**`.
- Vitest + `@testing-library/react` + `jsdom`; `vitest.config.ts` with `@` alias.
- Scripts: `dev`, `build`, `start`, `lint`, `typecheck` (`tsc --noEmit`), `test`, `test:watch`, `format`.

### 00.3 Folder skeleton
Create folders per specs §2.3 with `.gitkeep` where empty: `src/{config,core/ports,adapters,db,modules,components/{ui,layout,shared/{storefront,admin,forms,documents}},hooks,emails,lib/india}`, `scripts`, `public/brand`, `tests/helpers`.

### 00.4 Config system
- `src/config/schema.ts`: Zod schema exactly matching specs §3 (all blocks: `site`, `contact`, `legal`, `theme`, `localization`, `catalog`, `commerce`, `tax`, `shipping`, `payments`, `features`, `featureOptions`, `providers`, `auth`, `navigation`, `seo`, `notifications`) with sensible defaults for every optional key; cross-field checks via `superRefine` (e.g. `tax.gst.defaultClass` and every `productTypes.*.taxClass` exist in `tax.gst.classes`; slabs ascending with only the last unbounded; `gst.stateCode` is a valid Indian GST state code when `localization.country = 'IN'`; `shipping.rates = 'provider'` requires `providers.shipping ≠ 'manual'`; at least one payment method enabled). `export function defineConfig(input: SiteConfigInput): SiteConfig` (parses + throws formatted error listing each bad path); export types `SiteConfig`, `FeatureFlag`, `PaymentMethodId`, `ProductTypeKey`, `TaxClassKey`.
- `site.config.ts` at repo root with the example from specs §3.
- `src/config/index.ts`: `export const config = Object.freeze(siteConfig)`.
- `src/config/env.ts`: `import 'server-only'`; Zod-validate `process.env`; base vars always; provider vars conditionally required based on `config.providers`, `config.payments.*.enabled`, `config.auth.methods` (use `superRefine`). Honor `SKIP_ENV_VALIDATION=1`. Export `env`.
- `.env.example`: all vars from specs §4 grouped with comments.
- `src/config/features.ts`: `isEnabled(flag)`, `requireFeature(flag)` (calls `notFound()`), `<FeatureGate flag>` server component.
- Unit tests: valid config passes; invalid color/currency/missing name/unknown tax class/bad state code fails with readable message; `isEnabled` works.

### 00.5 Module registry skeleton
- `src/modules/registry.ts`: `ModuleManifest` type (`id`, `feature?`, `adminNav?: NavItem[]` with `roles`, `accountNav?: NavItem[]`), `modules` array (empty for now), `getAdminNav(role)`, `getAccountNav()` filtering by `isEnabled`. Unit test with fake manifests.

### 00.6 Theme & design system
- `npx shadcn@latest init` (neutral base, CSS variables). Add components: `button, input, label, textarea, card, badge, dialog, sheet, dropdown-menu, select, checkbox, radio-group, separator, skeleton, table, tabs, tooltip, sonner, form, avatar, pagination, scroll-area`.
- Root layout injects `<style>` with `:root{--primary:…;--primary-foreground:…;--accent:…;--radius:…}` from `config.theme` (convert hex → the color format your shadcn/Tailwind version uses; put conversion in `src/lib/color.ts` + test).
- `src/config/fonts.ts`: map `inter | poppins | manrope | dm-sans` → `next/font/google`; root layout applies `fonts[config.theme.font]`.
- `next-themes` `ThemeProvider` only if `config.theme.darkMode`; theme toggle in header.

### 00.7 Layouts & shell
- `src/app/layout.tsx`: `metadata` from config (`title.template`, `title.default`, `description`, `metadataBase` = `config.site.url`, `icons`, `openGraph` with `ogImage`), `<Toaster />`.
- `src/components/layout/Logo.tsx` (light/dark from config, `next/image`), `Header.tsx` (logo, `config.navigation.header` — Men/Women/Kids/Footwear, search icon, account icon, cart icon placeholders), `MobileNav.tsx` (Sheet), `Footer.tsx` (footer columns from config, contact + support hours, social icons for non-empty links, legal block: business name, registered address, grievance officer name/email/phone, `© {year} {config.site.name}` with year computed in IST).
- `src/app/(shop)/layout.tsx` uses Header + Footer; `src/app/(shop)/page.tsx` simple hero using `config.site.tagline`.
- `not-found.tsx`, `error.tsx`, `global-error.tsx`, `loading.tsx` (skeleton) — branded.
- `public/brand/`: placeholder `logo.svg`, `logo-dark.svg`, `favicon.ico`, `og-image.png`.

### 00.8 Shared toolkit (specs §19 rows marked Phase 00 — every file gets a 1-line header comment + 1-line TSDoc per export)
- `src/core/errors.ts`: `AppError(code, message, status)`, `NotFoundError`, `ForbiddenError`, `UnauthorizedError`, `ValidationError`, `ConflictError`, `OutOfStockError`.
- `src/core/types.ts`: `ActionResult<T>`, `Paginated<T>`, `NavItem`, `Role` (`'customer'|'staff'|'admin'`), `OrderAddress`.
- `src/lib/money.ts`: `formatMoney(minor, { currency = config.localization.currency, locale = config.localization.locale, hideZeroDecimals? })` (respects currency minor digits), `toMinor(decimal)`, `fromMinor(minor)`, `percentOff(price, mrp)`. Tests incl. INR lakh grouping (`₹1,23,456.00`) and JPY (0 decimals).
- `src/lib/datetime.ts`: `formatDate`, `formatDateTime`, `formatRelative`, `startOfDayInTz`, `addDaysInTz`, `financialYear(date) → '26-27'` — all use `config.localization.timezone`. Tests: UTC 2026-03-31T19:00Z is 1 Apr IST → FY `26-27`; formatting shows IST.
- `src/lib/india/states.ts` (28 states + 8 UTs with GST codes, ISO codes), `validators.ts` (`pincodeSchema`, `indianMobileSchema` + `normalizeMobile`, `gstinSchema` with checksum), `words.ts` (`amountInWordsINR`). Tests with known valid/invalid GSTINs and amounts (`₹1,00,00,000` → "One Crore").
- `src/lib/validation.ts`: `emailSchema`, `uuidSchema`, `moneyInputSchema` (accepts `"1,299.50"` → 129950), `paginationSchema`.
- `src/lib/utils.ts`: `cn`, `slugify`, `absoluteUrl(path)`.
- `src/lib/logger.ts`: tiny wrapper (`info/warn/error`, JSON in prod).
- `tests/helpers/config.ts`: `withConfig(overrides)` for tests.

### 00.9 CI
- `.github/workflows/ci.yml`: on push/PR → pnpm install (cache) → lint → typecheck → test → build with `SKIP_ENV_VALIDATION=1`.

## Files

Create: `site.config.ts`, `.env.example`, `.nvmrc`, `.prettierrc`, `vitest.config.ts`, `src/config/{schema,index,env,features,fonts}.ts(x)`, `src/modules/registry.ts`, `src/core/{errors,types}.ts`, `src/lib/{money,datetime,validation,utils,logger,color}.ts`, `src/lib/india/{states,validators,words}.ts`, `src/components/layout/{Logo,Header,MobileNav,Footer,ThemeToggle}.tsx`, `src/app/{layout,not-found,error,global-error}.tsx`, `src/app/(shop)/{layout,page,loading}.tsx`, `public/brand/*`, `tests/helpers/config.ts`, `.github/workflows/ci.yml`, tests.

## Acceptance criteria

- [x] `pnpm dev` shows branded home with header/footer from config.
- [x] Changing `site.name`, `logo`, `theme.colors.primary`, `theme.font` in `site.config.ts` updates title, header, footer, buttons, font — no other file edits.
- [x] Invalid `site.config.ts` fails `pnpm build` with a clear message naming the bad key.
- [x] Missing provider env var fails at startup only when that provider is selected.
- [x] ESLint errors when importing `@supabase/supabase-js` outside `src/adapters/`.
- [x] Dark mode toggle works when `theme.darkMode: true`; hidden when false.
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass; CI green. *(all pass locally; CI runs on first push)*
- [x] No hardcoded store name/colors/currency/timezone anywhere (`grep -ri shopnest src` only hits nothing or comments).
- [x] Money renders as `₹1,23,456.00`; dates render in IST regardless of server TZ (test with `TZ=UTC`).
- [x] Every Phase-00 shared file has a header comment and is listed in specs §19.

## Tests

`src/config/schema.test.ts`, `src/config/features.test.ts`, `src/modules/registry.test.ts`, `src/lib/money.test.ts`, `src/lib/datetime.test.ts`, `src/lib/india/*.test.ts`, `src/lib/validation.test.ts`, `src/lib/color.test.ts`, `src/lib/utils.test.ts`.

## Docs to update

- AGENTS.md §2 (status), §3 (confirm commands), §9 changelog.
- specs.md §3 if schema keys changed; §13 if components list changed; §17 for any deviation (e.g. Next.js version specifics, color format).
- docs/phases/README.md status row.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-00-foundation.md.
Read AGENTS.md, then specs.md §2, §3, §5, §13, §18.1–§18.2, §19 only. Follow the tasks in order,
run lint/typecheck/test after each task, then complete the doc updates listed in the phase file.
```

## Implementation notes

Deviations (details in specs §17 D21–D28):
- Next 16.5 + Cache Components; footer year uses a `'use cache'` component.
- shadcn 4: `cn` package (no clsx/tailwind-merge); `field` instead of `form`.
- Theme accent is `--brand-accent`; `lib/color.ts` exports `buildThemeCss` (Tailwind 4 takes hex directly, no conversion).
- `env-schema.ts` + `env.ts` + `instrumentation.ts`; added `site.logo.showName`; `invoicePrefix` ≤ 2 chars.
- `vitest.config.mts`; `jsdom@27` (31 needs Node ≥ 22.22); `ThemeProvider.tsx` wrapper silences a React 19 script warning.
- lucide 1.x has no brand icons → footer social links are text.

Follow-ups:
- Header search/account/cart buttons are placeholders (P04/P02/P05).
- Footer links to `/products`, `/categories/*`, `/orders/lookup`, `/pages/returns` 404 until P04/P07/P10.
- ESLint 10 works but `eslint-config-next` plugins declare peer `eslint ≤ 9` (warnings on install).
