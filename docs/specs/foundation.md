# Foundation (Phase 00)

Next.js 16.5 (App Router, **Cache Components** on) · React 19.3 · TypeScript 5.9 strict + `noUncheckedIndexedAccess` · Tailwind 4 · shadcn 4 (Radix, `radix-nova` style) · Zod 4 · Vitest 5 · Node 22 · pnpm 10.

## Run it

| Need | Command |
|------|---------|
| Dev server with a filled `.env` (see `.env.example`) | `pnpm dev` |
| UI only, no credentials (PowerShell) | `$env:SKIP_ENV_VALIDATION='1'; pnpm dev` |
| Database, scripts, storage, email | [data-and-adapters.md](data-and-adapters.md) |
| Quality gate (same as CI) | `pnpm lint; pnpm typecheck; pnpm format:check; pnpm test; pnpm build` |

The server **refuses to start** when a variable required by `site.config.ts` is missing ([instrumentation.ts](../../src/instrumentation.ts)). The error lists names, never values. `next build` doesn't require them.

## Where things are

| Path | Purpose |
|------|---------|
| `site.config.ts` | ★ All branding and store settings |
| `src/config/schema.ts` | Zod schema, cross-field checks, `defineConfig`, config types |
| `src/config/index.ts` | `config` (frozen, client-safe) |
| `src/config/env-schema.ts` | Env rules per provider (`parseEnv`, pure and testable) |
| `src/config/env.ts` | `env` (server-only) |
| `src/config/features.ts` | `isEnabled`, `requireFeature`, `FeatureGate` |
| `src/config/fonts.ts` | `theme.font` → next/font instance |
| `src/modules/registry.ts` | `ModuleManifest`, `getAdminNav(role)`, `getAccountNav()` |
| `src/core/errors.ts`, `types.ts` | `AppError` subclasses; `ActionResult`, `Paginated`, `Role`, `NavItem`, `OrderAddress` |
| `src/lib/` | money, datetime, validation, color, utils, logger, `india/*` (see specs §19) |
| `src/app/layout.tsx` | Metadata, font, theme CSS, providers, toaster |
| `src/app/(shop)/` | Storefront pages with header + footer |
| `src/components/layout/` | `Logo`, `Header`, `MobileNav`, `Footer`, `ThemeProvider`, `ThemeToggle` |
| `src/components/ui/` | shadcn primitives (generated; excluded from Prettier) |
| `tests/helpers/config.ts` | `makeConfig(overrides)`, `withConfig(overrides, load)` |

## How to

**Add a storefront page** → `src/app/(shop)/<route>/page.tsx`. Header/footer come from the layout; the content wrapper is already `max-w-7xl px-4`.

**Add a config key** → add it to `schema.ts` **with a default** → set it in `site.config.ts` → test in `schema.test.ts` → specs §3. Nested objects need `.prefault({})`, not `.default({})` (Zod 4 does not apply inner defaults with `.default`).

**Add an env var** → `env-schema.ts` (and `requiredByConfig` if provider-specific) → `.env.example` → specs §4.

**Gate an optional feature** → `requireFeature('x')` in the page, `<FeatureGate flag="x">` in JSX, and set `feature: 'x'` on the module manifest so its nav disappears.

**Add a module to navigation** → create `src/modules/<name>/module.ts`, add it to `modules` in `registry.ts`.

**Money / dates** → `formatMoney(paise)`, `formatDate`, `formatDateTime`, `financialYear`. Never call `toLocaleString` or `Intl` in components.

**Colors** → `primary` = buttons and links; `brand-accent` (`text-brand-accent`, `bg-brand-accent`) = sale tags and highlights. shadcn's `accent` is a neutral hover surface — do not use it for branding.

**Test with other settings**

```ts
const { isEnabled } = await withConfig({ features: { wishlist: false } }, () => import('@/config/features'));
const config = makeConfig({ providers: { email: 'console' } }); // for functions that take config
```

Component tests: add `// @vitest-environment jsdom` at the top of the file.

## Gotchas

- **Cache Components:** during prerender, reading the current time or random values needs `'use cache'` (see `CopyrightYear` in `Footer.tsx`) or a request-time boundary (`await connection()` inside `<Suspense>`). `cookies()`, `headers()`, `searchParams` and uncached DB reads must be inside `<Suspense>`.
- `error.tsx` receives `retry`, not `reset`. Middleware is `proxy.ts` in Next 16.
- Next's docs for the installed version are in `node_modules/next/dist/docs/`.
- `agentRules: false` in `next.config.ts` stops `next dev` rewriting `AGENTS.md`. Keep it.
- `LayoutProps<'/'>` types are generated; `pnpm typecheck` runs `next typegen` first.
- **shadcn 4:** components import `cn` from the `cn` package (not clsx/tailwind-merge). There is no `form` component — use `field` with react-hook-form `Controller`.
- lucide-react 1.x has **no brand icons** (footer social links are text).
- `server-only` is stubbed in Vitest; tests run with `TZ=UTC`.
- `jsdom` is pinned to 27 because 31 needs Node ≥ 22.22.
- ESLint blocks vendor SDKs outside `src/adapters/**` and `@/db` inside `src/components` / `src/hooks`.
