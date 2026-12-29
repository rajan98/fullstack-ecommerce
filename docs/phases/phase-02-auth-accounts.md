# Phase 02 — Authentication & Accounts

| Status | Depends on | Skills | Spec sections |
|--------|------------|--------|---------------|
| done | 01 | `implement-phase`, `db-schema-change`, `shared-code` | §7.2 (Auth & customers), §9, §10, §18.2, §19 |

> What was built and how to extend it: [../specs/auth-and-accounts.md](../specs/auth-and-accounts.md)

## Goal

Add Better Auth (users stored in our Postgres), roles (`customer`/`staff`/`admin`), the `defineAction` wrapper, auth pages, customer account area (profile, security, addresses), branded auth emails, and first-admin creation.

## Scope

**In:** Better Auth + admin plugin, auth schema, session helpers, middleware/proxy, `defineAction`, auth pages, account pages, addresses CRUD, auth emails, `create-admin` script, Google OAuth (config-driven, optional).
**Out:** admin customer management UI (P07), account orders (P07), wishlist (P09).

## Tasks

### 02.1 Better Auth setup
- Install `better-auth`. `src/lib/auth.ts`: `betterAuth({ database: drizzleAdapter(db, { provider: 'pg', schema }), emailAndPassword: { enabled: true, requireEmailVerification: config.auth.requireEmailVerification }, emailVerification: { sendVerificationEmail }, socialProviders: google only if in config.auth.methods, user.additionalFields: { role, phone }, plugins: [admin({ defaultRole: 'customer', adminRoles: ['admin'] }), nextCookies()], rateLimit: { enabled: true } })`.
- Generate auth schema with Better Auth CLI → `src/db/schema/auth.ts` (commit it); add `role` enum + `phone`; `.enableRLS()`; migrate.
- `src/lib/auth-client.ts` (`createAuthClient` + admin client plugin).
- `src/app/api/auth/[...all]/route.ts` (`toNextJsHandler`).

### 02.2 Session helpers (`src/modules/auth/session.ts`)
- `getSession()` (cached per request with React `cache`), `requireUser(nextPath?)` → redirect `/sign-in?next=…`, `requireRole(roles)` → `forbidden()`/403 page. `safeNextPath(input)` only allows paths starting with `/` and not `//`.

### 02.3 `defineAction` (`src/lib/action.ts`)
- Implement per specs §9 (feature → auth → rateLimit placeholder (no-op until P12) → Zod → handler → error mapping). Default `auth: 'user'`.
- Tests: unauthenticated rejected, wrong role rejected, feature-disabled rejected, Zod `fieldErrors` returned, `AppError` mapped, unknown error → generic message.

### 02.4 Route protection
- `src/middleware.ts` (or `proxy.ts` on Next 16+): if no session cookie and path starts with `/account` or `/admin` → redirect to `/sign-in?next=`. Optimistic only.
- `src/app/account/layout.tsx` → `requireUser()`; sidebar from `getAccountNav()` + core items.

### 02.5 Auth pages `src/app/(auth)/`
- `sign-in`, `sign-up`, `forgot-password`, `reset-password`, `verify-email` — centered card layout with logo; RHF + Zod; show Google button only if enabled; honour `next` param via `safeNextPath`.
- Header account menu: signed-out → Sign in; signed-in → Account, Orders, (Admin if staff/admin), Sign out.

### 02.6 Shared form components + account area
- **Shared form kit first** (`src/components/shared/forms/`, register in specs §19): `FormInput`, `FormTextarea`, `FormSelect`, `FormCheckbox`, `MoneyInput` (shows ₹, stores paise), `PhoneInput` (+91 prefix, uses `indianMobileSchema`), `PincodeInput` (6 digits), `StateSelect` (from `INDIAN_STATES`, value = GST state code), `GstinInput` (uppercase + checksum), `AddressForm` (full name, mobile, PIN, line1, line2, landmark, city, state; optional GSTIN for business purchases). All wrap shadcn `field` primitives and RHF `Controller` (shadcn 4 has no `form` component); no business logic inside.
- `addressSchema` in `src/lib/validation.ts` (uses India validators when `localization.country = 'IN'`) — reused by account, checkout (P06) and admin.
- `/account` profile (name, mobile), `/account/security` (change password, sign out other sessions), `/account/addresses` (list, add, edit, delete, set default shipping/billing).
- `addresses` table in `src/db/schema/customers.ts` per specs §7.2; `src/modules/customers/{module,service,actions,schemas}.ts`. Country fixed to `IN` while `shipping.countries` has one entry.

### 02.7 Emails
- `src/modules/notifications/send.ts`: `sendVerificationEmail`, `sendPasswordResetEmail` (catch + log errors).
- Templates `src/emails/{VerifyEmail,ResetPassword}.tsx` using `EmailLayout`.

### 02.8 First admin
- `scripts/create-admin.ts`: create user from `ADMIN_EMAIL`/`ADMIN_PASSWORD` if missing, set `role='admin'`, `email_verified=true`; idempotent. Add to `scripts/setup.ts`. Script `create-admin` in package.json.

## Files

Create: `src/lib/{auth,auth-client,action}.ts`, `src/db/schema/{auth,customers}.ts`, `src/app/api/auth/[...all]/route.ts`, `src/middleware.ts`, `src/modules/auth/{module,session}.ts`, `src/modules/customers/*`, `src/components/shared/forms/*`, `src/modules/notifications/send.ts`, `src/app/(auth)/**`, `src/app/account/**`, `src/emails/{VerifyEmail,ResetPassword}.tsx`, `scripts/create-admin.ts`, tests.
Modify: `src/db/schema/index.ts`, `src/modules/registry.ts`, `Header.tsx`, `scripts/setup.ts`, `src/config/env.ts`.

## Acceptance criteria

- [x] Sign up → verification email (console adapter in dev) → verify → sign in → sign out works.
- [x] Forgot/reset password works.
- [x] `/account/*` redirects anonymous users to sign-in and back after login.
- [x] Addresses CRUD works with Indian validation (PIN, +91 mobile, state select, optional GSTIN); default flags are exclusive per user.
- [x] Shared form components are used by the address and profile forms (no inline duplicates) and listed in specs §19.
- [x] `pnpm create-admin` creates an admin; staff/admin see "Admin" in account menu.
- [x] Google button appears only when `auth.methods` includes `google`.
- [x] `next=https://evil.com` is ignored (open-redirect safe).
- [x] All new tables have RLS; `pnpm run doctor` passes.

## Tests

`src/lib/action.test.ts`, `src/modules/auth/session.test.ts` (`safeNextPath`), `src/modules/customers/service.test.ts` (default address logic), schema tests for address input.

## Docs to update

AGENTS.md §2, §3 (`create-admin`), §9 · specs.md §7.2 (actual Better Auth columns), §9, §10 if changed · phases README.

## Kickoff prompt

```
Use skill implement-phase. Implement docs/phases/phase-02-auth-accounts.md.
Read AGENTS.md, specs.md §7.2 (Auth & customers), §9, §10. Check Better Auth docs for the installed version's exact API.
```

## Implementation notes

Deviations (specs §17 D37–D41):
- `proxy.ts` (Next 16). `staff` role needs a custom access-control map. `forbidden()` needs `experimental.authInterrupts`.
- Phone is `input: false` and saved by the profile action; `role` is never client-settable.
- Added beyond the plan: `customSyntheticUser` (no account enumeration), `safeNextPath` rejects `/.//host`, `create-admin` resets the password of an unverified squatter account before promoting.
- `useActionForm`, `SubmitButton`, `ConfirmDialog` built here (P03 reuses).
- Address service test runs only with `TEST_DATABASE_URL`.

Not verified: Google sign-in (no client credentials).

Follow-ups: `/account/orders` and `/admin` menu links 404 until P07 / P03; persistent rate limits in P12.
