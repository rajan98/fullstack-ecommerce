# Testing (Phase 12)

## Run

| Need | Command (PowerShell) |
|------|----------------------|
| Unit + contract tests | `pnpm test` |
| Integration tests too | set `TEST_DATABASE_URL` (dev DB), then `pnpm test` (~6 min on Supabase) |
| E2E | `pnpm build; $env:E2E_ALLOW_REMOTE_DB='true'; pnpm test:e2e` |
| One E2E file | `pnpm test:e2e cart` |
| First time | `pnpm exec playwright install chromium` |

`E2E_ALLOW_REMOTE_DB=true` is needed only when `DATABASE_URL` is not on localhost. Use it for a disposable dev database, never production.

## Where things are

| Path | Purpose |
|------|---------|
| `playwright.config.ts` | One worker; starts `pnpm start` unless the site already runs |
| `tests/e2e/support/global-setup.ts`, `db.ts` | Seed, test accounts, stock reset; removes test orders/users/products afterwards |
| `tests/e2e/support/fixtures.ts` | `test` (fails on CSP violations/page errors), `adminPage`, `addToCart`, `fillCheckout`, `placeCodOrder` |
| `tests/e2e/support/data.ts` | Test emails (`@e2e.example.com`), seeded products used |
| `tests/e2e/*.spec.ts` | Flows, `a11y` (axe + keyboard), `features-off`, `gst`, `checkout-razorpay` |
| `.github/workflows/ci.yml` (`e2e`) | Postgres service, local storage, test GSTIN, then a second build with all flags off |

## Skips

- `gst.spec`: needs `tax.gst.gstin` (CI injects a test GSTIN).
- `checkout-razorpay.spec`: needs Razorpay enabled with `rzp_test_` keys.
- `features-off.spec`: needs at least one feature with pages switched off.

## Writing specs

- Import `test`/`expect` from `./support/fixtures`, not from Playwright.
- Create data with the `@e2e.example.com` emails or `e2e-` slugs so cleanup removes it.
- Prefer role and label locators; scope to `getByRole('main')` when header/footer repeat a name.
