# Phase 12 — Hardening: Security, Performance, Accessibility, E2E

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| not-started | 08, 09, 10, 11 | `implement-phase`, `shared-code` | §14, §15, §16, §19 |

## Goal

Make the app production-grade: close security gaps, add rate limiting and headers, verify performance and accessibility targets, complete error handling/observability, remove duplicated code, and cover critical journeys with Playwright.

## Scope

**In:** security review + fixes, rate limiting, headers/CSP, cleanup cron, error/observability, perf & a11y audits, duplicate-code audit, Playwright suite, CI e2e job.
**Out:** new features.

## Tasks

### 12.1 Security review (produce `docs/security-review.md` checklist with results)
- Grep every `actions.ts`: all exports via `defineAction`; any `auth: 'public'` justified in a comment.
- Every route handler: input validated, auth checked where needed, no secrets in responses.
- IDOR checks: orders, invoices, credit notes, returns, addresses, cart lines, reviews, wishlist — ownership enforced in services (add tests where missing).
- `safeNextPath` used everywhere redirects take user input.
- Markdown sanitization, upload validation, Razorpay client + webhook signatures, Shiprocket webhook token, cron secret — verify with tests.
- PII: phone/email/address never logged; GSTIN shown only to owner/admin.
- `pnpm audit` clean (or documented exceptions). Enable GitHub secret scanning + Dependabot (`.github/dependabot.yml`).

### 12.2 Rate limiting
- Schema `rate_limits` (ops.ts). `src/lib/rate-limit.ts`: `rateLimit(key, limit, windowSec)` — fixed-window upsert in Postgres (`INSERT … ON CONFLICT DO UPDATE` returning count). Key = `${name}:${ip|userId}`; IP from `x-forwarded-for` first entry.
- Wire into `defineAction` `rateLimit` option and route handlers: contact (5/h), newsletter (5/h), review submit (10/h), back-in-stock (10/h), return request (5/h), place order (10/10min), order lookup (10/15min), pincode check (30/min), search suggest (60/min). Better Auth limits for auth endpoints.

### 12.3 Headers & config
- `next.config.ts` `headers()`: CSP built from config (self + storage host + `checkout.razorpay.com`/`api.razorpay.com` frames & scripts when Razorpay enabled + analytics domains when enabled), HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (allow `payment` for Razorpay), `frame-ancestors 'none'`. `poweredByHeader: false`.

### 12.4 Cleanup cron
- `/api/cron/cleanup`: delete guest carts untouched > 30 days, rate-limit rows older than 1 day, expired verification tokens; add to `vercel.json` (daily, ~03:00 IST = 21:30 UTC).

### 12.5 Errors & observability
- Consistent error pages; `global-error.tsx` reports to logger.
- `src/lib/logger.ts`: request id (from header or generated), JSON logs in prod, timestamps ISO UTC + IST field.
- Optional monitoring hook: `config.providers.monitoring?: 'none' | 'sentry'` — only add Sentry if user wants it; otherwise leave `none` and document.

### 12.6 Duplicate-code audit (shared code)
- Search for repeated helpers/components/schemas across `src/modules/**` and `src/app/**` (money/date formatting, address fields, status badges, price blocks, Zod schemas). Move to shared locations per rule of two; update imports; add/verify rows in specs §19; every shared file has its header comment.
- Add an ESLint rule/check script that flags `toLocaleString`/`toLocaleDateString`/`new Intl.NumberFormat` outside `src/lib/{money,datetime}.ts`.

### 12.7 Performance
- Review all list queries with `EXPLAIN ANALYZE` on seeded data (≥ 1,000 products × ~10 variants via `pnpm db:seed --large`); add missing indexes.
- Remove N+1 queries (batch with `inArray`).
- Bundle check (`@next/bundle-analyzer`); keep client JS minimal (server components by default; Razorpay script only on checkout).
- Lighthouse CI on home/PLP/PDP ≥ 90 (document results in implementation notes). Test on a throttled mid-range mobile profile (most Indian traffic is mobile).
- Follow-up from P04: mobile perf is 83–89 (desktop 99+). Client bundles include Zod + the whole `site.config` (via client components importing `@/config`) — the main candidate to trim.

### 12.8 Accessibility
- `@axe-core/playwright` on key pages: zero serious/critical violations.
- Keyboard-only walkthrough: header menu, filters Sheet, color/size selectors, size guide, cart drawer, checkout form, admin DataTable, dialogs.

### 12.9 Playwright E2E (`tests/e2e/`)
- Setup: test DB (`TEST_DATABASE_URL` or the disposable dev DB after `db:reset`), `local` storage, `console` email, `manual` shipping, seed fixture, admin login via storage state.
- Specs: `browse-search.spec.ts` (filters by size/color), `pdp.spec.ts` (color/size, size guide, pincode), `cart.spec.ts` (guest + merge on login, change size), `checkout-cod.spec.ts` (guest COD → invoice issued → admin ships with AWB → customer tracks via lookup → delivered → exchange request), `checkout-razorpay.spec.ts` (test mode; skipped without test keys), `gst.spec.ts` (intra vs inter-state totals on checkout and invoice), `admin-catalog.spec.ts`, `features-off.spec.ts`, `a11y.spec.ts`.
- CI job `e2e` with Postgres service container.

## Files

Create: `src/lib/rate-limit.ts`, `src/app/api/cron/cleanup/route.ts`, `docs/security-review.md`, `.github/dependabot.yml`, `playwright.config.ts`, `tests/e2e/**`, `scripts/seed-large.ts` (or `--large` flag).
Modify: `src/db/schema/ops.ts`, `src/lib/action.ts`, `next.config.ts`, `vercel.json`, `.github/workflows/ci.yml`, services needing fixes.

## Acceptance criteria

- [ ] Security checklist complete; all findings fixed or documented.
- [ ] Rate limits return friendly errors (429 / `{ok:false}`) and reset after window.
- [ ] Security headers present (verify with curl); site works with CSP (Razorpay checkout modal, images, analytics).
- [ ] No duplicated helpers/schemas found by the audit; specs §19 matches the code.
- [ ] Lighthouse ≥ 90 on home, PLP, PDP; axe zero serious/critical.
- [ ] All Playwright specs pass in CI.
- [ ] `pnpm run doctor` passes; no table without RLS.

## Tests

Rate-limit unit/integration; IDOR tests; full Playwright suite.

## Docs to update

AGENTS.md §2, §3 (`test:e2e`), §9 · specs.md §15, §16, §17, §19 · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-12-hardening.md.
Read AGENTS.md, specs.md §14, §15, §16, §19. Start with the security review (12.1) and record findings before fixing.
```

## Implementation notes

_(implementer fills in)_
