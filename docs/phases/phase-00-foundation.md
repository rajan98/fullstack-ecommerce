# Phase 00 — Foundation, Config & Design System

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| not-started | — | `implement-phase`, `site-config` | §2, §3, §5, §13 |

## Goal

Create the Next.js project skeleton with tooling, the `site.config.ts` single-source-of-truth system, feature-flag helpers, theme/design system (shadcn + CSS variables from config), and the storefront shell (header/footer) — so that editing `site.config.ts` rebrands the whole app.

## Scope

**In:** project scaffold, tooling, folder skeleton, config + env validation, feature helpers, module registry skeleton, theme, fonts, base layouts, error pages, money/utils, core error types, CI.
**Out:** database, auth, adapters (Phase 01+). Header search/cart/account are visual placeholders only.

## Tasks

### 00.1 Scaffold
- `pnpm create next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*"` (keep existing README.md, AGENTS.md, specs.md, docs/, .github/).
- Add `.nvmrc` (`22`), `"engines": { "node": ">=22" }`, `"packageManager"` field.
- `tsconfig.json`: `strict: true`, `noUncheckedIndexedAccess: true`.
- Install: `zod`, `server-only`, `clsx`, `tailwind-merge`, `lucide-react`, `next-themes`, `sonner`.

### 00.2 Tooling
- Prettier + `prettier-plugin-tailwindcss`; `.prettierrc`, `.prettierignore`.
- ESLint: Next defaults + `no-restricted-imports` rule blocking `@supabase/*`, `stripe`, `resend`, `razorpay`, `@google-cloud/*`, `@aws-sdk/*`, `nodemailer` everywhere **except** `src/adapters/**` (use `overrides`). Also block `@/db` imports from `src/components/**` and `src/app/**/page.tsx`-level client components (at minimum from `src/components/**`).
- Vitest + `@testing-library/react` + `jsdom`; `vitest.config.ts` with `@` alias.
- Scripts: `dev`, `build`, `start`, `lint`, `typecheck` (`tsc --noEmit`), `test`, `test:watch`, `format`.

### 00.3 Folder skeleton
Create folders per specs §2.3 with `.gitkeep` where empty: `src/{config,core/ports,adapters,db,modules,components/{ui,layout,shared},emails,lib}`, `scripts`, `public/brand`, `tests`.

### 00.4 Config system
- `src/config/schema.ts`: Zod schema exactly matching specs §3 with sensible defaults for every optional key; `export function defineConfig(input: SiteConfigInput): SiteConfig` (parses + throws formatted error listing each bad path); export types `SiteConfig`, `FeatureFlag` (`keyof features`), `ProviderConfig`.
- `site.config.ts` at repo root with the example from specs §3.
- `src/config/index.ts`: `export const config = Object.freeze(siteConfig)`.
- `src/config/env.ts`: `import 'server-only'`; Zod-validate `process.env`; base vars always; provider vars conditionally required based on `config.providers` / `config.auth.methods` (use `superRefine`). Honor `SKIP_ENV_VALIDATION=1`. Export `env`.
- `.env.example`: all vars from specs §4 grouped with comments.
- `src/config/features.ts`: `isEnabled(flag)`, `requireFeature(flag)` (calls `notFound()`), `<FeatureGate flag>` server component.
- Unit tests: valid config passes; invalid color/currency/missing name fails with readable message; `isEnabled` works.

### 00.5 Module registry skeleton
- `src/modules/registry.ts`: `ModuleManifest` type (`id`, `feature?`, `adminNav?: NavItem[]` with `roles`, `accountNav?: NavItem[]`), `modules` array (empty for now), `getAdminNav(role)`, `getAccountNav()` filtering by `isEnabled`. Unit test with fake manifests.

### 00.6 Theme & design system
- `npx shadcn@latest init` (neutral base, CSS variables). Add components: `button, input, label, textarea, card, badge, dialog, sheet, dropdown-menu, select, checkbox, radio-group, separator, skeleton, table, tabs, tooltip, sonner, form, avatar, pagination, scroll-area`.
- Root layout injects `<style>` with `:root{--primary:…;--primary-foreground:…;--accent:…;--radius:…}` from `config.theme` (convert hex → the color format your shadcn/Tailwind version uses; put conversion in `src/lib/color.ts` + test).
- `src/config/fonts.ts`: map `inter | poppins | manrope | dm-sans` → `next/font/google`; root layout applies `fonts[config.theme.font]`.
- `next-themes` `ThemeProvider` only if `config.theme.darkMode`; theme toggle in header.

### 00.7 Layouts & shell
- `src/app/layout.tsx`: `metadata` from config (`title.template`, `title.default`, `description`, `metadataBase` = `config.site.url`, `icons`, `openGraph` with `ogImage`), `<Toaster />`.
- `src/components/layout/Logo.tsx` (light/dark from config, `next/image`), `Header.tsx` (logo, `config.navigation.header`, search icon, account icon, cart icon placeholders), `MobileNav.tsx` (Sheet), `Footer.tsx` (footer columns from config, contact, social icons for non-empty links, `© {year} {config.site.name}`).
- `src/app/(shop)/layout.tsx` uses Header + Footer; `src/app/(shop)/page.tsx` simple hero using `config.site.tagline`.
- `not-found.tsx`, `error.tsx`, `global-error.tsx`, `loading.tsx` (skeleton) — branded.
- `public/brand/`: placeholder `logo.svg`, `logo-dark.svg`, `favicon.ico`, `og-image.png`.

### 00.8 Core utilities
- `src/core/errors.ts`: `AppError(code, message, status)`, `NotFoundError`, `ForbiddenError`, `UnauthorizedError`, `ValidationError`, `ConflictError`, `OutOfStockError`.
- `src/core/types.ts`: `ActionResult<T>`, `Paginated<T>`, `NavItem`, `Role` (`'customer'|'staff'|'admin'`).
- `src/lib/money.ts`: `formatMoney(minor, currency = config.commerce.currency, locale = config.commerce.locale)` (respects currency minor digits via `Intl.NumberFormat().resolvedOptions().maximumFractionDigits`), `toMinor(decimal)`, `fromMinor(minor)`. Tests incl. JPY (0 decimals).
- `src/lib/utils.ts`: `cn`, `slugify`, `absoluteUrl(path)`.
- `src/lib/logger.ts`: tiny wrapper (`info/warn/error`, JSON in prod).

### 00.9 CI
- `.github/workflows/ci.yml`: on push/PR → pnpm install (cache) → lint → typecheck → test → build with `SKIP_ENV_VALIDATION=1`.

## Files

Create: `site.config.ts`, `.env.example`, `.nvmrc`, `.prettierrc`, `vitest.config.ts`, `src/config/{schema,index,env,features,fonts}.ts(x)`, `src/modules/registry.ts`, `src/core/{errors,types}.ts`, `src/lib/{money,utils,logger,color}.ts`, `src/components/layout/{Logo,Header,MobileNav,Footer,ThemeToggle}.tsx`, `src/app/{layout,not-found,error,global-error}.tsx`, `src/app/(shop)/{layout,page,loading}.tsx`, `public/brand/*`, `.github/workflows/ci.yml`, tests.

## Acceptance criteria

- [ ] `pnpm dev` shows branded home with header/footer from config.
- [ ] Changing `site.name`, `logo`, `theme.colors.primary`, `theme.font` in `site.config.ts` updates title, header, footer, buttons, font — no other file edits.
- [ ] Invalid `site.config.ts` fails `pnpm build` with a clear message naming the bad key.
- [ ] Missing provider env var fails at startup only when that provider is selected.
- [ ] ESLint errors when importing `@supabase/supabase-js` outside `src/adapters/`.
- [ ] Dark mode toggle works when `theme.darkMode: true`; hidden when false.
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass; CI green.
- [ ] No hardcoded store name/colors/currency anywhere (`grep -ri shopnest src` only hits nothing or comments).

## Tests

`src/config/schema.test.ts`, `src/config/features.test.ts`, `src/modules/registry.test.ts`, `src/lib/money.test.ts`, `src/lib/color.test.ts`, `src/lib/utils.test.ts`.

## Docs to update

- AGENTS.md §2 (status), §3 (confirm commands), §9 changelog.
- specs.md §3 if schema keys changed; §13 if components list changed; §17 for any deviation (e.g. Next.js version specifics, color format).
- docs/phases/README.md status row.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-00-foundation.md.
Read AGENTS.md, then specs.md §2, §3, §5, §13 only. Follow the tasks in order,
run lint/typecheck/test after each task, then complete the doc updates listed in the phase file.
```

## Implementation notes

_(implementer fills in)_
