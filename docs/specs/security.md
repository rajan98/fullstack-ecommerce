# Security, rate limits & observability (Phase 12)

Review findings and their status: [docs/security-review.md](../security-review.md).

## Where things are

| Path | Purpose |
|------|---------|
| `src/lib/rate-limit.ts` | `RATE_LIMITS` table of limits, fixed-window counters in `rate_limits` |
| `src/lib/client-ip.ts` | Caller IP from the trusted proxy (`TRUSTED_PROXY_HOPS`, default 1); the auth route passes it to Better Auth as `x-client-ip` |
| `src/lib/auth.ts` (`rateLimit`) | Better Auth sign-in/up limits in `auth_rate_limits` |
| `src/config/security-headers.ts` | CSP, HSTS and the other headers (used by `next.config.ts`) |
| `src/instrumentation-client.ts` | Zod `jitless` in the browser (CSP blocks eval) |
| `src/lib/redact.ts` | Strips values from error text |
| `src/lib/logger.ts` | JSON logs in production with `time` (UTC) and `localTime` (IST); `requestId()` |
| `src/instrumentation.ts` | Redacts `console.error`/`warn`; `onRequestError` logs route errors |
| `src/modules/admin/cleanup.ts`, `api/cron/cleanup` | Daily: old guest carts, expired tokens and rate-limit rows (03:00 IST, `vercel.json`) |

## How to

- **Limit a public action:** add an entry to `RATE_LIMITS`, then `defineAction({ …, rateLimit: 'name' }, …)`. In a route handler call `limitRequest('name', request.headers)` and return `tooManyRequests(wait)`.
- **Allow a new browser script/image/frame domain:** add it in `security-headers.ts`, only when its provider/feature is on, and extend `security-headers.test.ts`.
- **Error monitoring:** none yet. Hook a service into `onRequestError` in `instrumentation.ts` (keep the redaction).

## Gotchas

- CSP is static because PPR can't use nonces, so `script-src` includes `'unsafe-inline'`.
- Browser code must not use `eval`/`new Function`; the E2E tests fail on any CSP violation.
- Never log raw errors from new loggers; pass them through `redactError`.
- Production (`next start`) refuses to start without `CRON_SECRET`.
- Testing limits locally: everyone shares one IP bucket; clear `rate_limits` / `auth_rate_limits`.
