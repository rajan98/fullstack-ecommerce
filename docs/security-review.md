# Security review (Phase 12.1)

Reviewed: whole codebase at `ceb5921` (Phase 11), by code reading; tests and `pnpm audit` run separately. Findings were recorded before any code fix.

Severity: 🔴 critical · 🟠 high · 🟡 medium · ⚪ low. **No critical or high findings.**

## Findings

| # | Severity | File | Lines | Vulnerability | Confidence | Status |
|---|----------|------|-------|---------------|------------|--------|
| 1 | 🟡 MEDIUM | `src/lib/auth.ts` | 50 | Pre-account takeover / login CSRF: the verification link signs in whoever opens it | 8/10 | **Fixed** |
| 2 | 🟡 MEDIUM | `src/lib/logger.ts` (via `src/lib/action.ts`) | 9 | Failed DB queries log their parameters: email, phone, address, possibly session tokens | 9/10 | **Fixed** |
| 3 | 🟡 MEDIUM | `src/modules/coupons/actions.ts`, `src/modules/checkout/actions.ts` | 15, 28 | Coupon codes can be guessed without limit (apply, preview, checkout cookie) | 8/10 | Open |
| 4 | ⚪ LOW | `src/modules/orders/access.ts` | 39 | `order_access` cookie survives sign-out for 30 days (shared computers) | 9/10 | Open |
| 5 | ⚪ LOW | `src/lib/auth.ts` | 91 | `/api/auth/admin/*` is reachable over HTTP, skipping the audit log and role guards | 9/10 | Open |
| 6 | ⚪ LOW | `src/lib/auth.ts` | 27 | Sign-up `name` is unchecked and printed in the verification email (attacker text from our domain) | 9/10 | Open |

### Details and intended fixes

Owner's decision (2026-12-29): fix #1 and #2 now; #3–#6 stay open for later.

1. **Verification auto sign-in.** An attacker registers the victim's email with their own password; the victim clicks "Verify" and is signed in while the attacker's password still works. **Fixed:** `autoSignInAfterVerification: false`; the verify page asks the visitor to sign in (or use "Forgot password", which revokes sessions).
2. **Logged query parameters.** Drizzle's error message is `Failed query: … params: …`. **Fixed:** `lib/redact.ts` strips values (params, Postgres `detail`, quoted input) in `logger`, the audit `failed` field, and — via `instrumentation.ts` — every `console.error`/`warn` (Next.js and Better Auth log there).
3. **Coupon guessing.** Different error messages reveal which codes exist. *Fix:* a shared per-IP limit wherever a code is evaluated.
4. **Order cookie after sign-out.** *Fix:* clear it on sign-out; remember orders at checkout only for guests.
5. **Better Auth admin endpoints.** *Fix:* list them in `disabledPaths` (server-side `auth.api` calls keep working).
6. **Email content spoofing.** *Fix:* validate `name` (length, no URLs or new lines) in `databaseHooks`.

### Additional rate limiting and hardening (from the review)

| Item | Status |
|------|--------|
| Return photo upload: per-IP limit, per-order cap, eligibility check, exact key format check | Open |
| Client IP for limits and audit: use the trusted proxy's `x-forwarded-for` entry | **Done** (`lib/client-ip.ts`) |
| Better Auth's limiter in database storage | **Done** |
| "Why public" comments on public actions; tests for `isCronRequest` and the order cookie | **Done** |
| Confirm: staff may see customer GSTINs (phase says "owner/admin") | Open (owner) |
| If GA4 is enabled, strip query strings so `?token=` URLs aren't recorded | Open (GA4 is off) |

## Checklist

| Area | Result | Key files |
|---|---|---|
| All `actions.ts` exports use `defineAction`; default is signed-in | OK | `src/lib/action.ts` |
| Public actions suit guest use | OK apart from limits above | `src/modules/*/actions.ts` |
| Staff/admin roles match specs §10 | OK | `orders/actions.ts`, `customers/admin-actions.ts` |
| Admin pages and exports guard their data | OK | `modules/auth/session.ts`, `api/admin/**` |
| Route handlers: validation, auth, no secrets | OK | `src/app/api/**`, `modules/admin/health.ts` |
| IDOR: orders, invoices, credit notes, returns | OK (see #4) | `orders/access.ts`, `orders/buyer-page.ts` |
| IDOR: addresses, cart, reviews, wishlist, customers | OK | module services |
| Order cookie signature, newsletter tokens, attempt ids | OK | `orders/access.ts`, `newsletter/service.ts` |
| Open redirects | OK | `modules/auth/next-path.ts` |
| XSS: markdown, JSON-LD, banner links, tracking URLs, emails | OK | `Markdown.tsx`, `JsonLd.tsx`, `banners/schemas.ts` |
| Upload validation and re-encoding | OK | `src/lib/images.ts` |
| Storage path traversal | OK | `adapters/storage/supabase.ts` |
| Razorpay signatures; COD webhook rejected | OK | `adapters/payment/razorpay.ts` |
| Shiprocket token, cron secret (timing-safe, fail closed) | OK | `adapters/shipping/shiprocket.ts`, `src/lib/cron.ts` |
| Server-side pricing, stock, coupon limits, refund locking | OK | `checkout/service.ts`, `coupons/service.ts` |
| SQL injection, LIKE escaping, CSV formula injection | OK | `reports.service.ts`, `lib/db-helpers.ts`, `lib/csv.ts` |
| RLS on all tables | OK | `drizzle/*.sql` |
| `pnpm audit` | Clean after overrides | 7 advisories (domutils via `react-email`, dev-only esbuild via drizzle-kit) fixed in `pnpm-workspace.yaml` |

Secret scanning is a GitHub repository setting (Settings → Code security): the owner must enable it. Dependabot: `.github/dependabot.yml`.
