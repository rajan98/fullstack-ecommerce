# Phase 11 — Hardening: Security, Performance, Accessibility, E2E

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| not-started | 08, 09, 10 | `implement-phase` | §14, §15, §16 |

## Goal

Make the app production-grade: close security gaps, add rate limiting and headers, verify performance and accessibility targets, complete error handling/observability, and cover critical journeys with Playwright.

## Scope

**In:** security review + fixes, rate limiting, headers/CSP, cleanup cron, error/observability, perf & a11y audits, Playwright suite, CI e2e job.
**Out:** new features.

## Tasks

### 11.1 Security review (produce `docs/security-review.md` checklist with results)
- Grep every `actions.ts`: all exports via `defineAction`; any `auth: 'public'` justified in a comment.
- Every route handler: input validated, auth checked where needed, no secrets in responses.
- IDOR checks: orders, addresses, cart lines, reviews, wishlist — ownership enforced in services (add tests where missing).
- `safeNextPath` used everywhere redirects take user input.
- Markdown sanitization, upload validation, webhook signatures, cron secret — verify with tests.
- `pnpm audit` clean (or documented exceptions). Enable GitHub secret scanning + Dependabot (`.github/dependabot.yml`).

### 11.2 Rate limiting
- Schema `rate_limits` (ops.ts). `src/lib/rate-limit.ts`: `rateLimit(key, limit, windowSec)` — fixed-window upsert in Postgres (`INSERT … ON CONFLICT DO UPDATE` returning count). Key = `${name}:${ip|userId}`; IP from `x-forwarded-for` first entry.
- Wire into `defineAction` `rateLimit` option and route handlers: contact (5/h), newsletter (5/h), review submit (10/h), place order (10/10min), order lookup (10/15min), search suggest (60/min). Better Auth limits for auth endpoints.

### 11.3 Headers & config
- `next.config.ts` `headers()`: CSP (self + storage host + Stripe/analytics domains when enabled — build CSP from config), HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `frame-ancestors 'none'`. `poweredByHeader: false`.

### 11.4 Cleanup cron
- `/api/cron/cleanup`: delete guest carts untouched > 30 days, rate-limit rows older than 1 day, expired verification tokens; add to `vercel.json` (daily).

### 11.5 Errors & observability
- Consistent error pages; `global-error.tsx` reports to logger.
- `src/lib/logger.ts`: request id (from header or generated), JSON logs in prod.
- Optional monitoring hook: `config.providers.monitoring?: 'none' | 'sentry'` — only add Sentry if user wants it; otherwise leave `none` and document.

### 11.6 Performance
- Review all list queries with `EXPLAIN ANALYZE` on seeded data (≥ 1,000 products script `pnpm db:seed --large`); add missing indexes.
- Remove N+1 queries (batch with `inArray`).
- Bundle check (`@next/bundle-analyzer`); keep client JS minimal (server components by default).
- Lighthouse CI on home/PLP/PDP ≥ 90 (document results in implementation notes).

### 11.7 Accessibility
- `@axe-core/playwright` on key pages: zero serious/critical violations.
- Keyboard-only walkthrough: header menu, filters Sheet, variant picker, cart drawer, checkout form, admin DataTable, dialogs.

### 11.8 Playwright E2E (`tests/e2e/`)
- Setup: test DB (`TEST_DATABASE_URL`), `local` storage, `console` email, seed fixture, admin login via storage state.
- Specs: `browse-search.spec.ts`, `cart.spec.ts` (guest + merge on login), `checkout-cod.spec.ts` (guest COD → admin ships → customer sees shipped via lookup), `checkout-stripe.spec.ts` (skipped without Stripe test keys), `admin-catalog.spec.ts`, `features-off.spec.ts` (config override build), `a11y.spec.ts`.
- CI job `e2e` with Postgres service container.

## Files

Create: `src/lib/rate-limit.ts`, `src/app/api/cron/cleanup/route.ts`, `docs/security-review.md`, `.github/dependabot.yml`, `playwright.config.ts`, `tests/e2e/**`, `scripts/seed-large.ts` (or `--large` flag).
Modify: `src/db/schema/ops.ts`, `src/lib/action.ts`, `next.config.ts`, `vercel.json`, `.github/workflows/ci.yml`, services needing fixes.

## Acceptance criteria

- [ ] Security checklist complete; all findings fixed or documented.
- [ ] Rate limits return friendly errors (429 / `{ok:false}`) and reset after window.
- [ ] Security headers present (verify with curl); site works with CSP (Stripe redirect, images, analytics).
- [ ] Lighthouse ≥ 90 on home, PLP, PDP; axe zero serious/critical.
- [ ] All Playwright specs pass in CI.
- [ ] `pnpm doctor` passes; no table without RLS.

## Tests

Rate-limit unit/integration; IDOR tests; full Playwright suite.

## Docs to update

AGENTS.md §2, §3 (`test:e2e`), §9 · specs.md §15, §16, §17 · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-11-hardening.md.
Read AGENTS.md, specs.md §14, §15, §16. Start with the security review (11.1) and record findings before fixing.
```

## Implementation notes

_(implementer fills in)_
