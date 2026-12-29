# Auth & Accounts (Phase 02)

Better Auth 1.7.32 (email + password, optional Google) with users in our Postgres, roles `customer` / `staff` / `admin`, `defineAction` for mutations, account area and shared form kit.

## Where things are

| Path | Purpose |
|------|---------|
| `src/lib/auth.ts` | Better Auth server config (server only) |
| `src/lib/auth-client.ts` | `authClient` for client components |
| `src/app/api/auth/[...all]` | Auth endpoints |
| `src/proxy.ts` | Signed-out redirect for `/account/*`, `/admin/*`; sets `x-pathname` |
| `src/modules/auth/session.ts` | `getSession`, `requireUser`, `requireRole` |
| `src/modules/auth/{roles,next-path,schemas}.ts` | `hasRole`, access control; `safeNextPath`, `signInPath`; form schemas |
| `src/lib/action.ts` | `defineAction` |
| `src/app/(auth)/**` | sign-in, sign-up, forgot/reset password, verify email |
| `src/app/account/**` | Profile, addresses, security |
| `src/modules/customers/` | Profile + address service, actions, schemas, components |
| `src/modules/notifications/send.ts` | Verification and reset emails |
| `src/components/shared/forms/`, `src/hooks/useActionForm.ts` | Form kit (specs §19) |
| `src/db/schema/{auth,customers}.ts` | `user`, `session`, `account`, `verification`, `addresses` |
| `scripts/create-admin.ts` | First admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` |

## How to

**Protect a page** — inside a `<Suspense>` child (see `AccountSection`):

```tsx
const user = await requireUser();              // redirects to /sign-in?next=…
const admin = await requireRole(['admin']);    // renders forbidden.tsx for other roles
```

**Add a mutation**

```ts
'use server';
export const doThing = defineAction({ schema, auth: ['admin', 'staff'] }, async (input, { user }) => { … });
```

Default `auth` is `'user'`. Always scope queries by `user.id` (see `customers/service.ts`).

**Add a form** — `useActionForm({ schema, defaultValues, action })` + `FormInput`, `FormSelect`, `FormCheckbox`, `PhoneInput`, `PincodeInput`, `StateSelect`, `GstinInput`, `MoneyInput`, `SubmitButton`. Address fields: `<AddressForm control={form.control} />` with `addressSchema`.

**Add an account page** → page under `src/app/account/` using `AccountSection`, plus `accountNav` in the module manifest.

**Dev emails** — `providers.email: 'console'` writes `.emails/*.html`; open the link in the file.

## Gotchas

- `getSession` calls `connection()` first. Without it the DB login handshake runs during Next's runtime prefetch and dev shows a `crypto.randomBytes` error.
- Each page needs its own `<Suspense>` for its data: the layout boundary is already revealed during client navigation.
- Pages reading `searchParams` wrap the reader in `<Suspense>` (`AuthSuspense`).
- `phone` and `role` are `input: false`: users can't set them through auth endpoints. Phone is saved by the profile action.
- `customSyntheticUser` in `auth.ts` must include every user field, or sign-up reveals registered emails. Update it when adding a user column.
- `safeNextPath` is the only way to use a `next` parameter.
- Better Auth rejects requests from origins other than `NEXT_PUBLIC_SITE_URL`; on another port, override it.
- `create-admin` replaces the password of an existing **unverified** account before promoting it.
- The verification link does **not** sign in (`autoSignInAfterVerification: false`), so whoever registered an address can't hand an account to its real owner. Verification links carry `verified=1` so `/verify-email` asks to sign in.
- Database errors are redacted before logging (`lib/redact.ts`, installed on `console` by `instrumentation.ts`). Don't log raw query parameters yourself.
- Rate limits are Better Auth's in-memory defaults (per instance) until Phase 12.
