# Setup and go-live guide

From an empty machine to a live store on **Vercel + Supabase**.

1. [What you need](#1-what-you-need)
2. [Run it in a new project](#2-run-it-in-a-new-project)
3. [Environment variables](#3-environment-variables)
4. [Make it yours](#4-make-it-yours)
5. [What you can switch](#5-what-you-can-switch)
6. [Go live](#6-go-live)
7. [Optional services](#7-optional-services)
8. [Go-live checklist](#8-go-live-checklist)
9. [After launch](#9-after-launch)
10. [Troubleshooting](#10-troubleshooting)

## 1. What you need

| Thing | To run locally | To go live |
|-------|----------------|------------|
| Node 22, pnpm 10, Git | **Mandatory** | **Mandatory** |
| Supabase project (database + file storage) | **Mandatory** ¹ | **Mandatory**, a separate one for production |
| Vercel account | No | **Mandatory** (Pro plan, see [6.3](#63-vercel)) |
| Domain name | No | **Mandatory** for email and a real store |
| Resend account (email) | No, emails are saved to `.emails/` | **Mandatory** ² |
| Razorpay account (online payment) | Optional | Optional, Cash on Delivery works without it |
| Shiprocket account (couriers) | Optional | Optional, you can type tracking numbers by hand |
| Google OAuth client (Google sign-in) | Optional | Optional |
| Plausible or GA4 (analytics) | Optional | Optional |
| GSTIN | No | Needed to charge GST ³ |

¹ Or any Postgres plus `providers.storage: 'local'` (development only).
² In production the `console` email provider **sends nothing**. New customers must verify their email before they can sign in, so without real email nobody can finish signing up.
³ With no GSTIN the store charges no GST and issues a "Bill of Supply". Ask your CA what applies to you.

## 2. Run it in a new project

```sh
git clone <your-repo-url> my-store
cd my-store
pnpm install
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
```

Fill these in `.env`:

| Variable | Where to get it |
|----------|-----------------|
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` |
| `DATABASE_URL` | Supabase → **Connect** → **Transaction pooler** (port 6543) |
| `DIRECT_DATABASE_URL` | Supabase → **Connect** → **Session pooler** (port 5432). Not "Direct connection", which is IPv6-only |
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API Keys → secret key (`sb_secret_…`) |
| `BETTER_AUTH_SECRET` | Run `pnpm generate-secret` |
| `CRON_SECRET` | Run `pnpm generate-secret` again |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Your first admin login |

The connection strings contain `[YOUR-PASSWORD]`; replace it with the database password. URL-encode special characters (`@` → `%40`, `#` → `%23`).

```sh
pnpm run setup --demo       # tables, storage buckets, admin, demo products, health check
pnpm dev                    # store: http://localhost:3000   admin: http://localhost:3000/admin
```

- Leave out `--demo` for an empty store (only the starter policy pages are added).
- `setup` is safe to run again. It adds only what is missing, including any starter page you deleted.
- `pnpm run doctor` rechecks everything at any time. `✗` must be fixed; `!` is a warning.
- Always type `pnpm run setup` and `pnpm run doctor`. Without `run`, pnpm runs its own commands.

## 3. Environment variables

Secrets go in `.env` (local) or Vercel's settings (live). Never commit them.

| Variable | Needed |
|----------|--------|
| `NEXT_PUBLIC_SITE_URL`, `DATABASE_URL`, `BETTER_AUTH_SECRET` | **Always** |
| `DIRECT_DATABASE_URL` | **Always** for `setup`, migrations and `doctor` |
| `CRON_SECRET` | **Always** in production (`pnpm start`, Vercel) |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | When storage is `supabase` |
| `RESEND_API_KEY`, `EMAIL_FROM` | When email is `resend` |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | When Razorpay is enabled |
| `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_WEBHOOK_TOKEN` | When shipping is `shiprocket` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | When Google sign-in is on |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Only while running `setup` / `create-admin` |
| `STORAGE_PUBLIC_BUCKET`, `STORAGE_PRIVATE_BUCKET`, `LOCAL_STORAGE_DIR`, `TRUSTED_PROXY_HOPS` | Optional, defaults are fine on Vercel |
| `ALLOW_DB_RESET` | Development only. **Never** set it for production |

The server refuses to start and names any missing variable.

## 4. Make it yours

Everything here is in [site.config.ts](../site.config.ts). Money is in paise (`4900` = ₹49). After a change, restart `pnpm dev`; on Vercel, commit and push.

### Mandatory before launch

The shipped values are placeholders.

| Setting | Keys |
|---------|------|
| Store name and description | `site.name`, `tagline`, `description` |
| Logo, favicon, share image | Replace the files in `public/brand/` |
| Contact details | `contact.*` |
| Legal identity and grievance officer | `legal.*` (required by India's e-commerce rules) |
| New-order notification address | `notifications.adminEmails` |
| Seller GSTIN, state, tax rates and HSN codes | `tax.gst.*`. The rates shipped are **examples** |
| Delivery methods and prices | `shipping.methods`, `shipping.pickup` |
| Cash on Delivery limits and fee | `payments.cod` |
| Return window | `featureOptions.returns` |

### Optional

| Setting | Keys |
|---------|------|
| Colors, corner radius, font, dark mode | `theme.*` |
| Product types, sizes, color swatches | `catalog.*` |
| Order and invoice number prefixes | `commerce.*Prefix` (decide before the first real order) |
| Stock rules, unpaid order timeout, customer cancel | `commerce.*` |
| Menus, social links, search keywords | `navigation`, `social`, `seo` |

The default header menu links to categories `men`, `women`, `kids` and `footwear`. Create categories with those slugs, or edit `navigation.header`.

## 5. What you can switch

### Providers

| Area | Works today | Listed in config but **not built** | Where |
|------|-------------|-----------------------------------|-------|
| Database | Postgres (Supabase, or any other by changing the URLs) | — | `.env` |
| File storage | `supabase`, `local` (development only) | `gcs`, `s3` | `providers.storage` |
| Email | `resend`, `console` (development only) | `smtp` | `providers.email` |
| Online payment | `razorpay`, `cod` | `stripe` | `payments.<id>.enabled` |
| Shipping | `manual`, `shiprocket` (never tried against the live service) | — | `providers.shipping` |

Do not select a "not built" option; the store will fail when it first uses it (see Phase 14).

- At least one payment method must stay enabled.
- Changing storage after you have uploaded images does not move the files.

### Features

Set to `true` or `false` in `features`. Switching one off hides its menus, buttons and pages; its data is kept.

| Flag | What it controls |
|------|------------------|
| `guestCheckout` | Buying without an account |
| `wishlist` | Saved items |
| `reviews` | Ratings and reviews, with moderation |
| `coupons` | Discount codes |
| `newsletter` | Email signup and subscriber list |
| `banners` | Home page banners |
| `cmsPages` | Policy and content pages, contact form. Keep on, or provide the policies elsewhere |
| `recentlyViewed` | Recently viewed products |
| `returns` | Returns and exchanges |
| `backInStock` | "Notify me" for sold-out sizes |
| `analytics` | Plausible or GA4 script (off by default) |

### Other switches

| Switch | Values |
|--------|--------|
| `auth.methods` | `['email']` or `['email', 'google']` |
| `auth.requireEmailVerification` | `true` (recommended) or `false` |
| `tax.mode` | `gst`, `simple` (one flat rate) or `none` |
| `shipping.rates` | `flat` (your prices) or `provider` (Shiprocket live prices) |
| `shipping.pincodeCheck` | PIN code check on product pages |

The store is built for India (GST, PIN codes, Indian states). Selling in another country or currency has not been tested.

## 6. Go live

### 6.1 Production database

1. Create a **new** Supabase project, region **Mumbai (ap-south-1)**. Don't reuse your development project.
2. Note its connection strings, URL and secret key (same places as in section 2).
3. Check the plan's backup and pausing rules. Free projects have no automatic backups and can be paused when idle.

### 6.2 Create the tables and the first admin

Make a file named `.env.prod` (Git ignores it; Next.js never loads it) with the **production** values of every variable your providers need, plus `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD`. Then:

```sh
pnpm exec tsx --env-file=.env.prod --tsconfig tsconfig.scripts.json scripts/setup.ts
```

- Do **not** add `--demo`: there is no command to remove demo data.
- Anything missing from `.env.prod` is read from your development `.env`, so list every value, or run this from a fresh clone that has no `.env`.
- Check the output shows the production setup you expect, then delete `.env.prod` or keep it somewhere safe.

### 6.3 Vercel

**Plan:** [vercel.json](../vercel.json) runs jobs every 15 minutes and every 2 hours. The free Hobby plan only allows daily jobs (the deploy is rejected) and is for non-commercial use. Use **Pro**.

1. Push the repository to GitHub and import it in Vercel. The framework (Next.js) and pnpm are detected.
2. Settings → General → Node.js version **22.x**.
3. Settings → Functions → region **Mumbai (bom1)**, next to the database.
4. Settings → Environment Variables (**Production**): everything from section 3 that applies. Leave out `ADMIN_*`, `DIRECT_DATABASE_URL` and `ALLOW_DB_RESET`.
5. In `site.config.ts` set `providers.email: 'resend'` ([7.1](#71-email-resend-needed-to-go-live)). Commit and push.
6. Deploy. Open `https://<domain>/api/health`; it should report `"status":"ok"`.
7. Add your domain (Settings → Domains), set `NEXT_PUBLIC_SITE_URL=https://<your-domain>` and **redeploy**. This value is built into the site, and sign-in fails if it doesn't match the address in the browser.

Preview deployments have different addresses and would use production data if given the same variables. Give previews their own Supabase project, or don't set variables for them.

The scheduled jobs need no extra setup: Vercel sends `CRON_SECRET` with each call. Schedules are in UTC (IST is UTC+5:30).

### 6.4 Add your catalog

Sign in at `/admin`, then: categories → size charts → products (or **Products → Import** with a CSV, see [csv-format.md](csv-format.md)) → banners → review the pages under **Pages**. Each starter page ends with a "Template text" note: edit the text and remove the note.

Add a second admin: they sign up, then you change their role under **Customers**.

## 7. Optional services

### 7.1 Email: Resend (needed to go live)

1. Create a Resend account and add your domain; add the DNS records it shows (SPF, DKIM) and a DMARC record.
2. Create an API key.
3. Set `providers.email: 'resend'`, `RESEND_API_KEY`, and `EMAIL_FROM` (for example `Store <orders@yourdomain.com>`).

Without a verified domain Resend only delivers to your own address.

### 7.2 Online payment: Razorpay

Try test mode first; it has not yet been run with real test keys in this project.

1. Razorpay dashboard → **Test mode** → API Keys. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and a `RAZORPAY_WEBHOOK_SECRET` you choose (`pnpm generate-secret`).
2. Account & Settings → Payment capture → **automatic**.
3. Webhooks → `https://<public-domain>/api/webhooks/razorpay`, same secret, events `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`. Razorpay can't reach `localhost`.
4. Set `payments.razorpay.enabled: true`, then deploy.
5. Place a test order, refund it in the admin, and check the invoice and credit note.
6. For real money: finish Razorpay KYC (it checks your policy pages), then replace the keys with **live** ones and create the webhook again in live mode.

### 7.3 Couriers: Shiprocket

See [shiprocket.md](shiprocket.md). It has no sandbox: every booking is real and charged.

### 7.4 Google sign-in

1. Google Cloud console → Credentials → OAuth client (Web application).
2. Redirect URI `https://<domain>/api/auth/callback/google` (and `http://localhost:3000/api/auth/callback/google` for development).
3. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `auth.methods: ['email', 'google']`.

### 7.5 Analytics

Set `features.analytics: true` and `featureOptions.analytics: { provider: 'plausible' | 'ga4', id: '…' }`. It loads only in production.

## 8. Go-live checklist

**Must do**

- [ ] All "mandatory before launch" settings in section 4 filled in
- [ ] Separate production database, set up **without** `--demo`
- [ ] Email domain verified; a real sign-up receives its verification email
- [ ] `NEXT_PUBLIC_SITE_URL` is the `https` domain; `/api/health` is ok
- [ ] About, shipping, returns, privacy, terms and grievance pages reviewed and template notes removed
- [ ] GSTIN, state, rates and HSN codes checked by your CA; a test invoice reviewed
- [ ] One real order placed, shipped, delivered and returned end to end
- [ ] If Razorpay: live keys and live webhook; a small real payment and refund
- [ ] Strong admin password and a second admin
- [ ] Database backups turned on, and you know how to restore one
- [ ] Open [security findings](security-review.md) fixed, at least coupon guessing

**Should do**

- [ ] GitHub secret scanning on (Settings → Code security)
- [ ] CI passing on `main`
- [ ] Uptime monitor on `/api/health`
- [ ] Error monitoring (none is built in; see [security.md](specs/security.md))
- [ ] Sitemap (`/sitemap.xml`) submitted to Google Search Console
- [ ] Analytics on
- [ ] Mobile speed check (Lighthouse was 87–93; the target is 90+)

## 9. After launch

| Task | How |
|------|-----|
| Change settings or code | Commit and push; Vercel redeploys |
| Change an environment variable | Edit in Vercel, then redeploy |
| Release that changes the database (new files in `drizzle/`) | **Before** pushing, run the command in 6.2 against production. It applies only new migrations. Back up first |
| Logs and errors | Vercel → Logs |
| Scheduled jobs | Vercel → Settings → Cron Jobs |
| Admin changes history | Admin → Audit log |

CI (`.github/workflows/ci.yml`) needs no secrets: it switches to keyless providers for its tests. Its end-to-end tests rely on the demo products and Cash on Delivery, so heavy catalog or checkout changes may need test updates ([testing.md](specs/testing.md)).

## 10. Troubleshooting

| Problem | Fix |
|---------|-----|
| "Missing or invalid environment variables" | Add the named ones, or switch that provider or feature off |
| Database connection fails | Check the password and its URL encoding; use the pooler strings |
| Migrations pending | Run `setup` (or `pnpm db:migrate` for development) |
| Bucket missing | `pnpm run setup` |
| Verification email never arrives | Email is still `console`, or the Resend domain isn't verified |
| Sign-in fails only on the live site | `NEXT_PUBLIC_SITE_URL` doesn't match the address; fix and redeploy |
| Vercel rejects the deploy over cron jobs | Use Pro, or make every schedule in `vercel.json` daily (unpaid online orders and tracking then update only once a day) |
| Product images missing on a live site | Storage is `local`; use `supabase` |
| Unpaid orders never expire | `CRON_SECRET` not set, or cron jobs not running |

Not covered: Docker and other clouds (not built; see [Phase 13](phases/phase-13-deployment.md) and [Phase 14](phases/phase-14-cloud-portability.md)).
