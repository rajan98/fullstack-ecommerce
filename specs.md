# ShopNest — Technical Specification

> **For AI agents:** This is the single source of truth for architecture and contracts.
> Sections are numbered (`§N`) so you can jump directly: search for `## §6` etc.
> Read only the sections your task needs. `AGENTS.md` is the short index; phase plans live in `docs/phases/`.
> When implementation deviates from this spec, update the spec **and** add a row to §17 Decision Log.

---

## §0 Table of Contents

| § | Section | Read when |
|---|---------|-----------|
| 1 | Product overview | Always (short) |
| 2 | Architecture & folder layout | Creating any new file |
| 3 | Site config (`site.config.ts`) | Branding, store settings, new config keys |
| 4 | Environment variables | Adding providers/secrets |
| 5 | Modules & feature flags | Adding/toggling features |
| 6 | Provider adapters (ports) | Storage, payments, email, shipping, cloud migration |
| 7 | Data model | Any DB work |
| 8 | Routes & pages | Any UI/route work |
| 9 | Server actions & data access conventions | Any mutation or query |
| 10 | Auth & roles | Protected pages/actions |
| 11 | Pricing, checkout & payments flow | Cart/checkout/payment work |
| 12 | Order lifecycle (state machine) | Order work |
| 13 | Design system & UI | Any UI work |
| 14 | Caching & performance | Queries, revalidation |
| 15 | Security | Always for actions/routes/uploads |
| 16 | Testing & quality gates | Before finishing a task |
| 17 | Decision log | When you make/modify a decision |
| 18 | India localization & GST (IST, INR, states, GST engine, invoices) | Prices, tax, dates, addresses, invoices, reports |
| 19 | Shared Code Catalog (reusable helpers/components) | **Before writing any helper, component, hook or schema** |

---

## §1 Product Overview

**ShopNest** is a modular, white-label, full-stack e-commerce web app. One config file rebrands the whole store.

**Launch profile:** India-based **clothing & footwear** store — INR, IST (`Asia/Kolkata`), GST (CGST/SGST/IGST), Razorpay + Cash on Delivery, Indian addresses (states, PIN codes, +91 mobiles), optional Shiprocket shipping. All of it is config-driven (§3, §18) so the same codebase can serve other countries/verticals.

**Actors**
- **Guest** — browse, search, cart, guest checkout (if enabled), order lookup.
- **Customer** — everything a guest can + account, addresses, order history, wishlist, reviews.
- **Staff** — admin panel: catalog, inventory, orders, content. No user/role management.
- **Admin** — everything, including customers/roles, coupons, settings view, audit log.

**Core (always on):** catalog (fashion: product types, sizes, colors, size charts), search, cart, checkout, tax (GST), payments, shipping, orders + GST invoices, auth/accounts, admin panel.
**Optional (feature flags):** wishlist, reviews, coupons, newsletter, banners, CMS pages, recently viewed, returns & exchanges, back-in-stock alerts, analytics, guest checkout.
**Switchable providers:** payments (Razorpay, COD, Stripe), shipping (manual, Shiprocket), storage (Supabase, local, GCS, S3), email (Resend, console, SMTP).

**Non-goals (v1):** multi-vendor marketplace, multi-language i18n, multi-currency pricing, subscriptions, POS, phone-OTP login (needs an SMS adapter — future), GST e-invoicing (IRN/QR, only needed above ₹5 Cr turnover), multi-warehouse. Architecture must not block adding them later.

---

## §2 Architecture & Folder Layout

### §2.1 Tech stack

| Concern | Choice | Why |
|---------|--------|-----|
| Framework | Next.js (latest stable, App Router) + React 19 + TypeScript (strict) | One codebase for UI + backend |
| Package manager / runtime | pnpm, Node 22 LTS | Fast, deterministic |
| Styling | Tailwind CSS + shadcn/ui (Radix) | Copy-in components, themeable via CSS vars |
| Forms / validation | react-hook-form + Zod | Same Zod schema on client and server |
| Database | PostgreSQL (Supabase-hosted) | Portable: any Postgres works |
| ORM / migrations | Drizzle ORM + drizzle-kit, driver `postgres` (postgres-js) | Type-safe SQL, plain SQL migrations, no vendor lock |
| Auth | Better Auth (Drizzle adapter) | Users live in **our** Postgres → portable across clouds |
| File storage | `StorageProvider` port → Supabase Storage adapter (default) | Swappable for GCS / S3 / local |
| Payments | `PaymentProvider` port → **Razorpay** (UPI/cards/netbanking/wallets) + **Cash on Delivery**; Stripe adapter later (P14). Each toggled in `config.payments` | Swappable |
| Shipping | `ShippingProvider` port → **Manual** (default) + **Shiprocket** (P08, disabled by default) | Swappable |
| Tax | `tax` module: GST engine (default) / simple % / none — `config.tax.mode` | Config-driven (§18) |
| Email | `EmailProvider` port → Resend (prod) / Console (dev); templates with React Email | Swappable |
| Charts | Recharts | Admin dashboard |
| Tests | Vitest (unit/integration), Playwright (e2e) | |
| Hosting | Vercel (default) or Docker (Cloud Run / ECS / any VM) | |

### §2.2 Layering (dependency direction →)

```
app/ (routes, pages, layouts)            ← composes UI, calls actions/services
  └─> modules/<name>/actions.ts         ← "use server": validate + authorize + call service + revalidate
        └─> modules/<name>/service.ts   ← business logic (server-only)
              ├─> db/ (Drizzle)          ← data access
              └─> adapters/<kind>        ← via factory: getStorage(), getPayment(id), getEmail(), getShipping()
                    └─> core/ports       ← interfaces only (no vendor imports)
config/ is importable from everywhere. core/ imports nothing from app/modules/adapters.
```

**Hard rules**
1. Vendor SDKs (`@supabase/*`, `stripe`, `resend`, `@google-cloud/*`, `@aws-sdk/*`, `razorpay`, `nodemailer`) and vendor HTTP APIs (e.g. Shiprocket REST) may be used **only** inside `src/adapters/**`. SDK imports enforced by ESLint `no-restricted-imports`.
2. Pages/components never query the DB directly — they call `service.ts` (reads) or `actions.ts` (mutations).
3. A module imports another module only through that module's `service.ts` or `components/` — never its internals.
4. Core modules may call optional modules **only** behind `isEnabled('<feature>')`.
5. Store name, logo, colors, currency, locale, timezone, tax rates, contact details are **never** hardcoded — read from `config`.
6. **Reuse before you write.** Check the Shared Code Catalog (§19) before writing a helper/component/hook/schema. Code needed by 2+ modules lives in a shared location and gets a §19 row (rule of two).
7. Dates are stored UTC (`timestamptz`) and **displayed only via `src/lib/datetime.ts`** (config timezone, IST by default).

### §2.3 Folder layout

```
/
├── AGENTS.md                 # AI entry point (short index)
├── specs.md                  # this file
├── README.md                 # human quick start
├── site.config.ts            # ★ single source of truth for branding & store settings
├── .env.example              # all env vars, grouped by provider
├── drizzle.config.ts
├── next.config.ts
├── vitest.config.mts
├── vercel.json               # cron jobs
├── docs/phases/              # phase plans + status index
├── docs/specs/               # implementation specs: what is built and how to extend it
├── .github/skills/           # AI skills (how-to workflows)
├── .github/workflows/ci.yml
├── public/brand/             # logo.svg, logo-dark.svg, favicon.ico, og-image.png
├── drizzle/                  # generated SQL migrations (never edit applied ones)
├── scripts/                  # db-migrate, db-reset, seed, setup, doctor (+ lib/); create-admin, migrate-storage later
├── tests/contracts/          # adapter contract suites
├── tests/e2e/                # Playwright
└── src/
    ├── app/
    │   ├── (shop)/           # storefront (header/footer layout)
    │   ├── (auth)/           # sign-in, sign-up, password flows (minimal layout)
    │   ├── account/          # customer area (requires session)
    │   ├── admin/            # admin panel (requires staff/admin)
    │   ├── api/              # route handlers: auth, webhooks, cron, health, search
    │   ├── layout.tsx, not-found.tsx, error.tsx, global-error.tsx
    │   └── sitemap.ts, robots.ts, manifest.ts
    ├── config/
    │   ├── schema.ts         # Zod schema + defineConfig() + types
    │   ├── index.ts          # export const config (validated site.config)
    │   ├── env-schema.ts     # env rules per provider (pure parseEnv)
    │   ├── env.ts            # validated env (server-only)
    │   ├── features.ts       # isEnabled(), requireFeature(), <FeatureGate>
    │   └── fonts.ts          # supported next/font map
    ├── core/
    │   ├── ports/            # storage.ts, payment.ts, email.ts, shipping.ts (interfaces only)
    │   ├── errors.ts         # AppError, NotFoundError, ForbiddenError, ValidationError
    │   └── types.ts          # ActionResult, Money, Paginated<T>, shared domain types
    ├── adapters/
    │   ├── storage/          # index.ts (factory), supabase.ts, local.ts, [gcs.ts, s3.ts]
    │   ├── payment/          # index.ts (factory), razorpay.ts, cod.ts, [stripe.ts]
    │   ├── shipping/         # index.ts (factory), manual.ts, shiprocket.ts
    │   └── email/            # index.ts (factory), resend.ts, console.ts, [smtp.ts]
    ├── db/
    │   ├── client.ts         # Drizzle client singleton
    │   ├── columns.ts        # shared column helpers (id, timestamps, money)
    │   └── schema/           # one file per domain + index.ts barrel
    ├── modules/
    │   ├── registry.ts       # list of module manifests (nav items, feature flag)
    │   └── <module>/
    │       ├── module.ts     # manifest: id, feature flag (if optional), adminNav, accountNav
    │       ├── service.ts    # server-only business logic + reads
    │       ├── actions.ts    # "use server" mutations via defineAction()
    │       ├── schemas.ts    # Zod input schemas (shared with forms)
    │       ├── components/   # UI for this module
    │       └── *.test.ts
    ├── components/           # ★ shared UI — see §19 before adding
    │   ├── ui/               # shadcn primitives (generated, don't hand-edit logic)
    │   ├── layout/           # Header, Footer, Logo, MobileNav, AdminShell
    │   └── shared/
    │       ├── storefront/   # ProductCard, Price, ColorSwatches, SizeSelector, PincodeChecker…
    │       ├── admin/        # PageHeader, DataTable, ImageUploader, ConfirmDialog…
    │       ├── forms/        # FormInput, MoneyInput, PhoneInput, PincodeInput, StateSelect, AddressForm…
    │       └── documents/    # InvoiceDocument, CreditNoteDocument, PackingSlip (printable)
    ├── hooks/                # ★ shared client hooks: useActionForm, useDebounce, useUrlState
    ├── emails/               # React Email templates + emails/components (EmailLayout…)
    ├── lib/                  # ★ shared pure/server helpers — see §19 before adding
    │   ├── auth.ts, auth-client.ts
    │   ├── action.ts         # defineAction() wrapper (§9)
    │   ├── money.ts          # formatMoney, toMinor, fromMinor, percentOff
    │   ├── datetime.ts       # formatDate/DateTime in config timezone, financialYear()
    │   ├── india/            # states.ts (GST codes), validators.ts (PIN, mobile, GSTIN), words.ts
    │   ├── validation.ts     # shared Zod schemas (email, uuid, money, pagination, address)
    │   ├── db-helpers.ts     # paginate(), sequences (nextDocumentNumber), conditional updates
    │   ├── cache-tags.ts     # all cache tag builders (§14)
    │   ├── logger.ts
    │   └── utils.ts          # cn(), slugify(), absoluteUrl()
    ├── instrumentation.ts    # validates env when the server starts
    └── proxy.ts              # Next 16 middleware: optimistic auth redirects only (P02)
```

**Module list**

| Module | Type | Feature flag | Owner phase |
|--------|------|--------------|-------------|
| `catalog` (products, variants, categories, size charts) | core | — | 03, 04 |
| `auth` (session helpers, account) | core | — | 02 |
| `customers` (addresses, admin customers) | core | — | 02, 07 |
| `cart` | core | — | 05 |
| `tax` (GST / simple / none engine) | core | — | 06 |
| `checkout` (pricing engine, place order) | core | — | 06 |
| `shipping` (rates, serviceability, shipments via port) | core | — | 06, 07, 08 |
| `orders` (+ invoices, credit notes) | core | — | 06, 07 |
| `admin` (dashboard, reports, GST reports, audit) | core | — | 03, 11 |
| `notifications` (email senders) | core | — | 02, 06, 07 |
| `returns` (returns & exchanges) | optional | `returns` | 07 |
| `wishlist` | optional | `wishlist` | 09 |
| `reviews` | optional | `reviews` | 09 |
| `recently-viewed` | optional | `recentlyViewed` | 09 |
| `back-in-stock` | optional | `backInStock` | 09 |
| `coupons` | optional | `coupons` | 10 |
| `newsletter` | optional | `newsletter` | 10 |
| `banners` | optional | `banners` | 10 |
| `cms` (pages + contact form) | optional | `cmsPages` | 10 |
| `analytics` | optional | `analytics` | 11 |

---

## §3 Site Config (`site.config.ts`)

One file controls branding and store behavior. It is validated by Zod at startup (`src/config/schema.ts`); invalid config fails the build with a readable error. Secrets **never** go here — only in env (§4).

```ts
// site.config.ts
import { defineConfig } from '@/config/schema';

export default defineConfig({
  site: {
    name: 'ShopNest',
    tagline: 'Style that fits. Delivered across India.',
    description: 'ShopNest — clothing and footwear for men, women and kids.',
    url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
    logo: { light: '/brand/logo.svg', dark: '/brand/logo-dark.svg', width: 32, height: 32 },  // showName: true by default
    favicon: '/brand/favicon.ico',
    ogImage: '/brand/og-image.png',
  },
  contact: {
    email: 'support@shopnest.example',
    phone: '+91 98765 43210',
    whatsapp: '',                     // empty = hidden
    address: '12 MG Road, Bengaluru, Karnataka 560001',
    supportHours: 'Mon–Sat, 10:00–19:00 IST',
  },
  legal: {                            // shown in footer/invoices; required by Consumer Protection (E-Commerce) Rules, 2020
    businessName: 'ShopNest Retail Private Limited',
    registeredAddress: '12 MG Road, Bengaluru, Karnataka 560001',
    grievanceOfficer: { name: 'Grievance Officer', email: 'grievance@shopnest.example', phone: '+91 98765 43210' },
    defaultCountryOfOrigin: 'India',
  },
  social: { instagram: '', facebook: '', x: '', youtube: '' },   // empty = hidden
  theme: {
    colors: { primary: '#111827', primaryForeground: '#FFFFFF', accent: '#E11D48' },
    radius: '0.375rem',
    font: 'inter',                    // key from src/config/fonts.ts
    darkMode: false,
  },
  localization: {
    country: 'IN',                    // ISO-3166 alpha-2 (store's home country)
    currency: 'INR',                  // ISO 4217; money in paise
    locale: 'en-IN',                  // Intl formatting → ₹1,23,456.00
    timezone: 'Asia/Kolkata',         // IST — all display, reports, financial year
  },
  catalog: {
    productTypes: {                   // drives admin form presets, filters, default tax class
      apparel:     { label: 'Clothing',    taxClass: 'apparel',     sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'], attributes: ['material', 'fit', 'pattern', 'sleeve', 'neck', 'occasion', 'care'] },
      footwear:    { label: 'Footwear',    taxClass: 'footwear',    sizes: ['UK 5', 'UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'], attributes: ['upperMaterial', 'soleMaterial', 'closure', 'heelHeight', 'occasion', 'care'] },
      accessories: { label: 'Accessories', taxClass: 'accessories', sizes: ['Free Size'], attributes: ['material', 'care'] },
    },
    genders: ['men', 'women', 'kids', 'unisex'],
    colorSwatches: { Black: '#111111', White: '#FFFFFF', Navy: '#1F2A44', Blue: '#1E63B5', Red: '#C62828', Maroon: '#6D1A2A', Olive: '#556B2F', Beige: '#D9C7A7', Grey: '#9E9E9E', Brown: '#6B4423' },
  },
  commerce: {
    orderNumberPrefix: 'SN',          // → SN-000123
    invoicePrefix: 'SN',              // → SN/26-27/000123 (GST: ≤ 16 chars, unique per FY)
    inventory: { trackStock: true, allowBackorder: false, lowStockThreshold: 5 },
    pendingOrderTtlMinutes: 30,
    allowCustomerCancel: true,        // customer may cancel while status = confirmed
  },
  tax: {                              // full rules in §18
    mode: 'gst',                      // 'gst' | 'simple' | 'none'
    pricesIncludeTax: true,           // India: listed prices/MRP are GST-inclusive
    gst: {
      gstin: '',                      // seller GSTIN; empty = unregistered → no GST charged, "Bill of Supply"
      stateCode: '29',                // seller's GST state code (29 = Karnataka) → CGST+SGST vs IGST
      classes: {                      // EXAMPLE rates — verify with your CA; editable any time
        apparel:     { label: 'Apparel',     hsn: '6109', slabs: [{ upToUnitValue: 250000, rate: 5 }, { rate: 18 }] },
        footwear:    { label: 'Footwear',    hsn: '6403', slabs: [{ upToUnitValue: 250000, rate: 5 }, { rate: 18 }] },
        accessories: { label: 'Accessories', hsn: '4202', slabs: [{ rate: 18 }] },
      },
      defaultClass: 'apparel',
      shippingTax: { mode: 'highest_item_rate' },   // or { mode: 'fixed', rate: 18 }
    },
    simple: { rate: 0, label: 'Tax' },  // used only when mode = 'simple' (non-India stores)
  },
  shipping: {
    countries: ['IN'],
    rates: 'flat',                    // 'flat' (methods below) | 'provider' (live courier rates; needs providers.shipping ≠ 'manual')
    methods: [
      { id: 'standard', label: 'Standard (4–7 days)', amount: 4900, freeOver: 99900, etaDays: 7 },
      { id: 'express',  label: 'Express (1–3 days)',  amount: 14900 },
    ],
    pickup: { pincode: '560001', locationName: 'Primary' },
    defaultParcel: { weightGrams: 500, lengthCm: 30, breadthCm: 25, heightCm: 5 },
    pincodeCheck: true,               // PDP "Check delivery" box
    shiprocket: {                     // used only when providers.shipping = 'shiprocket' (P08)
      pickupLocation: 'Primary',      // must match pickup location name in Shiprocket panel
      courierSelection: 'recommended',// 'recommended' | 'cheapest' | 'fastest'
      autoCreateShipment: false,      // create Shiprocket order + AWB when order is confirmed
      autoSchedulePickup: false,
    },
  },
  payments: {                         // enable/disable each method here; key order = display order
    razorpay: { enabled: true,  label: 'Pay online (UPI, Cards, Netbanking, Wallets)' },
    cod:      { enabled: true,  label: 'Cash on Delivery', fee: 0, minOrderValue: 0, maxOrderValue: 500000 },
    stripe:   { enabled: false, label: 'International cards' },   // adapter in P14
  },
  features: {
    guestCheckout: true,
    wishlist: true,
    reviews: true,
    coupons: true,
    newsletter: true,
    banners: true,
    cmsPages: true,
    recentlyViewed: true,
    returns: true,
    backInStock: true,
    analytics: false,
  },
  featureOptions: {
    reviews: { requirePurchase: true, autoApprove: false },
    returns: { windowDays: 7, allowExchange: true, nonReturnableTag: 'non-returnable',
               reasons: ['Size too small', 'Size too large', 'Damaged or defective', 'Different from description', 'Changed my mind'] },
    analytics: { provider: 'plausible', id: '' },   // 'plausible' | 'ga4'
  },
  providers: {
    storage: 'supabase',              // 'supabase' | 'local' | 'gcs' | 's3'
    email: 'resend',                  // 'resend' | 'console' | 'smtp'
    shipping: 'manual',               // 'manual' | 'shiprocket'
  },
  auth: { methods: ['email'], requireEmailVerification: true },   // add 'google' to enable OAuth
  navigation: {
    header: [
      { label: 'Men', href: '/categories/men' }, { label: 'Women', href: '/categories/women' },
      { label: 'Kids', href: '/categories/kids' }, { label: 'Footwear', href: '/categories/footwear' },
      { label: 'New In', href: '/products?sort=newest' },
    ],
    footer: [
      { title: 'Shop', links: [{ label: 'All products', href: '/products' }] },
      { title: 'Help', links: [{ label: 'Track order', href: '/orders/lookup' }, { label: 'Returns & exchanges', href: '/pages/returns' }] },
    ],
  },
  seo: { keywords: ['clothing', 'footwear', 'fashion India'] },   // titleTemplate/defaultTitle derive from site.name
  notifications: { adminEmails: ['orders@shopnest.example'] },
});
```

**Rules**
- All money values in config are **integers in minor units** (paise: 4900 = ₹49.00).
- Tax rates in config are **percent numbers** (`5`, `18`, `0.25`); the engine converts to basis points internally.
- A payment method/shipping provider is active only if enabled here **and** its env vars are present (`pnpm run doctor` reports gaps).
- `src/config/index.ts` exports `config` (typed, frozen). Import it as `import { config } from '@/config'`.
- Client components may import `config` (it contains no secrets).
- Theme colors are injected as CSS variables in the root layout: `--primary`, `--primary-foreground`, `--brand-accent`, `--brand-accent-foreground` (auto black/white), `--radius`. A near-black `primary` is swapped with its foreground in dark mode. shadcn's `--accent` stays a neutral hover color.
- Derived defaults: `seo.titleTemplate` = `"%s | <site.name>"`, `seo.defaultTitle` and `site.logo.alt` = `site.name`, so a rename needs one edit. `site.logo.showName` (default `true`) shows the name beside the logo image; set `false` for wordmark logos.
- `commerce.invoicePrefix` is max **2** characters (credit note `<prefix>C/YY-YY/000000` must fit 16).
- Adding a config key: update Zod schema (with default) → `site.config.ts` → usage → this section. See skill `site-config`.

---

## §4 Environment Variables

Rules live in `src/config/env-schema.ts`; `src/config/env.ts` (`server-only`) exports `env` and `src/instrumentation.ts` validates it when the server starts (not during `next build`). Variables for a provider are **required only when that provider is selected/enabled** (`config.providers`, `config.payments.<id>.enabled`, `auth.methods`). `SKIP_ENV_VALIDATION=1` is for CI and UI-only local previews (defaults still apply).

Local file: `.env` (or `.env.local`) — both gitignored; never commit. Use a **dev** Supabase project locally, never production.

| Var | Required when | Purpose |
|-----|---------------|---------|
| `NEXT_PUBLIC_SITE_URL` | always | Absolute URL (emails, OAuth, webhooks, SEO) |
| `DATABASE_URL` | always | Runtime Postgres URL. Supabase: **transaction pooler** (port 6543) → client uses `prepare: false` |
| `DIRECT_DATABASE_URL` | migrations, scripts | Supabase **session pooler** (port 5432); the "direct connection" host is IPv6-only |
| `BETTER_AUTH_SECRET` | always | 32+ random chars |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | `auth.methods` has `google` | OAuth |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | storage=`supabase` | Server-side storage access (service role / secret key — never exposed to browser) |
| `STORAGE_PUBLIC_BUCKET` | storage≠local | Public assets bucket (default `public-assets`) |
| `STORAGE_PRIVATE_BUCKET` | storage≠local | Private files (default `private-assets`) |
| `LOCAL_STORAGE_DIR` | storage=`local` | Dev only, default `./.storage` |
| `RESEND_API_KEY`, `EMAIL_FROM` | email=`resend` | |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | email=`smtp` | |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | `payments.razorpay.enabled` | Key id is sent to the browser via the server payload only |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | `payments.stripe.enabled` (P14) | |
| `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD` | shipping=`shiprocket` | Shiprocket **API user** (Settings → API), not the main login |
| `SHIPROCKET_WEBHOOK_TOKEN` | shipping=`shiprocket` | Shared secret sent by Shiprocket in the `x-api-key` header of tracking webhooks |
| `ALLOW_DB_RESET` | dev only | `true` enables `pnpm db:reset` (refuses when `NODE_ENV=production`) |
| `GCS_BUCKET_PUBLIC`, `GCS_BUCKET_PRIVATE`, `GCP_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS` | storage=`gcs` | |
| `S3_REGION`, `S3_BUCKET_PUBLIC`, `S3_BUCKET_PRIVATE`, `S3_PUBLIC_URL`, `S3_ENDPOINT`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | storage=`s3` | `S3_ENDPOINT` for R2/MinIO |
| `CRON_SECRET` | always (prod) | Protects `/api/cron/*` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | setup script only | First admin user |

`.env.example` must list every variable grouped by provider with comments.

---

## §5 Modules & Feature Flags

### §5.1 Module manifest

```ts
// src/modules/wishlist/module.ts
import type { ModuleManifest } from '@/modules/registry';
export const wishlistModule: ModuleManifest = {
  id: 'wishlist',
  feature: 'wishlist',                 // omit for core modules
  accountNav: [{ label: 'Wishlist', href: '/account/wishlist', icon: 'Heart' }],
  adminNav: [],
};
```

`src/modules/registry.ts` exports `modules: ModuleManifest[]` and helpers `getAdminNav(role)`, `getAccountNav()` that filter out disabled features. Navigation is **never** hand-written in layouts — it comes from the registry.

### §5.2 Feature helpers (`src/config/features.ts`)

| Helper | Use in | Behavior when disabled |
|--------|--------|------------------------|
| `isEnabled(flag)` | anywhere | returns `false` |
| `requireFeature(flag)` | page/layout (server) | calls `notFound()` |
| `<FeatureGate flag="reviews">…</FeatureGate>` | JSX | renders nothing |
| `defineAction({ feature: 'reviews' }, …)` | server actions | returns `{ ok:false, error:'Feature disabled' }` |

### §5.3 Disabling rules
- DB tables of optional modules **always exist** (migrations are linear and unconditional). Disabling hides UI, routes, nav and actions only.
- Disabling a feature must never break a build or a page — verify by toggling each flag off in tests (`tests/features-off.test.ts`).
- Core code reaches an optional module only behind `isEnabled()` (e.g. `catalog/restock.ts` → back-in-stock).

---

## §6 Provider Adapters (Ports & Adapters)

**Decision:** adapters (not duplicate modules). Each external capability has a port (interface) in `src/core/ports/`, one file per vendor in `src/adapters/<kind>/`, and a factory `src/adapters/<kind>/index.ts` that picks the implementation from `config.providers`. Business code calls only the factory. Adding GCP/AWS = add one adapter file + env vars; no business code changes.

**Database portability** is achieved differently: Drizzle talks plain Postgres, so Supabase → Cloud SQL / RDS / Neon is a `DATABASE_URL` change + `pg_dump`/`pg_restore`. No DB adapter layer is needed (we do not use Supabase JS client for data, nor Supabase Auth, nor PostgREST).

### §6.1 Storage port

```ts
// src/core/ports/storage.ts
export type Visibility = 'public' | 'private';
export interface UploadInput { key: string; body: Buffer | Uint8Array; contentType: string; visibility: Visibility; cacheControl?: string }
export interface StorageProvider {
  readonly id: 'supabase' | 'local' | 'gcs' | 's3';
  upload(input: UploadInput): Promise<{ key: string }>;
  delete(key: string, visibility: Visibility): Promise<void>;
  getPublicUrl(key: string): string;                                  // public bucket only, sync
  getSignedUrl(key: string, expiresInSeconds: number): Promise<string>; // private bucket
  exists(key: string, visibility: Visibility): Promise<boolean>;
  list(prefix: string, visibility: Visibility): AsyncIterable<string>; // for migrations
  ensureBuckets(options?: { dryRun?: boolean }): Promise<{ missing: string[] }>; // setup; dryRun for doctor/health
  /** Hostname pattern for next/image remotePatterns */
  readonly publicHost: string | null;
}
```

**Rules:** DB stores **keys only** (e.g. `products/<productId>/<uuid>.webp`), never full URLs. URLs are built at render time via `getStorage().getPublicUrl(key)`. Key builders live in `src/lib/storage-keys.ts`. This makes moving providers a pure file copy (`scripts/migrate-storage.ts`). Adapters take plain options; only the factory reads `env`. `local` returns relative `/api/files/...` URLs (private files need an HMAC-signed link).

### §6.2 Payment port

```ts
// src/core/ports/payment.ts
export interface CreatePaymentInput {
  orderId: string; orderNumber: string; amount: number; currency: string;
  customer: { name: string; email: string; phone: string };
}
export type CreatePaymentResult =
  | { kind: 'client'; providerRef: string; clientPayload: unknown }      // Razorpay Checkout.js (default)
  | { kind: 'redirect'; url: string; providerRef: string }               // Stripe Checkout (P14)
  | { kind: 'offline'; providerRef: null };                              // COD
export type PaymentEvent =
  | { type: 'payment.succeeded'; eventId: string; providerRef: string; paymentId: string; amount: number }
  | { type: 'refund.succeeded'; eventId: string; providerRef: string; paymentId: string; refundId: string; amount: number }
  | { type: 'payment.failed' | 'payment.expired'; eventId: string; providerRef: string; paymentId?: string }
  | { type: 'ignored'; eventId: string };
export interface PaymentProvider {
  readonly id: PaymentMethodId;   // 'razorpay' | 'cod' | 'stripe'
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  /** Client-flow providers (Razorpay): verify the browser callback signature. */
  verifyClientPayment?(payload: unknown): Promise<{ providerRef: string; paymentId: string }>;
  parseWebhook(request: Request): Promise<PaymentEvent>; // MUST verify signature, throw on invalid
  refund(input: { paymentId?: string; amount: number; idempotencyKey: string }): Promise<{ refundRef: string }>;
}
```

Events carry the provider's order id (`providerRef`); the order is found through `payments.provider_ref`.

Factory: `getPayment(id)` (also for disabled methods, so old orders still receive webhooks), `getEnabledPayments()` (methods with `enabled: true` in `config.payments`, in key order). Labels and COD rules (fee, min/max order value) come from `config.payments`, not the adapter. Razorpay uses its REST API (no SDK).

### §6.3 Email port

```ts
// src/core/ports/email.ts
export interface SendEmailInput { to: string | string[]; subject: string; react: React.ReactElement; replyTo?: string }
export interface EmailProvider { readonly id: 'resend' | 'console' | 'smtp'; send(input: SendEmailInput): Promise<{ id: string }> }
```

Adapters render the template to HTML + plain text (`render` from `react-email`); `console` writes to `.emails/` and sends nothing in production.

Email sending goes through `src/modules/notifications/send.ts` helpers (e.g. `sendOrderConfirmation(order)`) which render React Email templates and never throw into the caller's transaction (errors logged).

### §6.4 Shipping port

```ts
// src/core/ports/shipping.ts (money in paise, weight in grams; adapters convert)
export type Parcel = { weightGrams: number; lengthCm: number; breadthCm: number; heightCm: number };
export type RateQuote = { courierId: string; courierName: string; amount: number; etaDays: number | null; codAvailable: boolean };
export type CreateShipmentInput = {
  orderId: string; orderNumber: string; reference: string; orderDate: Date; email: string;
  paymentMode: 'prepaid' | 'cod'; codAmount: number; orderValue: number; shippingAddress: OrderAddress;
  items: { name: string; sku: string; quantity: number; unitPrice: number; hsn: string | null }[];
  parcel: Parcel; courierId?: string;
  manual?: { carrier: string; trackingNumber: string; trackingUrl?: string };   // manual adapter
};
export type ShipmentResult = { providerShipmentId: string; providerOrderId?: string; awb: string; courierName: string; trackingUrl?: string };
export type ShipmentRef = { providerShipmentId: string; providerOrderId?: string; awb: string };
export type ShipmentStatus = 'created' | 'pickup_scheduled' | 'picked_up' | 'in_transit' | 'out_for_delivery' | 'delivered' | 'rto' | 'cancelled' | 'exception';
export type TrackingUpdate = { awb: string; status: ShipmentStatus | null; events: TrackingEvent[] };  // TrackingEvent in core/types
export interface ShippingProvider {
  readonly id: 'manual' | 'shiprocket';
  readonly automated: boolean;                 // books couriers and reports tracking
  checkServiceability(input: { deliveryPincode: string; parcel: Parcel; cod: boolean }): Promise<{ serviceable: boolean; codAvailable: boolean; etaDays: number | null }>;
  getRates(input: ServiceabilityInput & { declaredValue: number }): Promise<RateQuote[]>;   // preferred courier first
  createShipment(input: CreateShipmentInput): Promise<ShipmentResult>;
  schedulePickup(shipment: ShipmentRef): Promise<{ scheduledAt: Date | null }>;
  getLabelUrl(shipments: ShipmentRef[]): Promise<string>;
  track(awb: string): Promise<TrackingUpdate | null>;
  parseWebhook(rawBody: string, headers: Headers): TrackingUpdate | null;   // MUST verify the token, throw on invalid
  cancelShipment(shipment: ShipmentRef): Promise<void>;
  checkSetup?(): Promise<void>;                // used by doctor
}
```

- **manual** (default, `automated: false`): serviceable = valid PIN within `shipping.countries`; rates = `config.shipping.methods` (amounts before `freeOver`; `etaDays` of the first method gives the estimate); `createShipment` returns the staff-entered carrier/AWB/link; courier methods throw.
- **shiprocket** (`adapters/shipping/shiprocket.ts`, statuses in `shiprocket-status.ts`; `docs/shiprocket.md`): token cached in `integration_tokens` (re-login within 24 h of expiry or on 401); serviceability cached 10 min; 15 s timeout; `createShipment` = create order (`reference` as order_id, `sub_total` = COD amount) + assign AWB (quoted courier, else preferred); webhook auth = `x-api-key`.
- Factory: `getShipping()`; `getFlatShipping()` (manual adapter) is the fallback.
- Business code: `modules/shipping/service.ts` (checkout/PDP options; flat rates if the courier API fails), `shipments.ts` (manual tracking, booking, pickup, cancel, labels), `tracking.ts` (`applyTrackingUpdate`, `syncShipments`), `hooks.ts` (auto-book on confirm, cancel booking on order cancel; called by `orders/service.transition`).

### §6.5 Contract tests
`tests/contracts/<kind>.contract.ts` exports a reusable suite. Every adapter must pass it. Local/console/manual/COD adapters run in CI always; vendor adapters run when their env vars are present.

---

## §7 Data Model

### §7.1 Conventions
- Tables/columns `snake_case`; Drizzle TS fields `camelCase`.
- PK `id uuid default gen_random_uuid()` — except Better Auth tables (`user`, `session`, `account`, `verification`) which use `text` ids; FKs to `user.id` are `text`.
- `created_at`, `updated_at` `timestamptz` on every mutable table (helper `timestamps` in `src/db/columns.ts`).
- **Money = integer minor units** (paise, column type `integer`), currency stored on orders/payments.
- **Tax rates = integer basis points** (`rate_bps`: 5% = 500).
- Every table calls `.enableRLS()` with **no policies** → Supabase's public REST API cannot read data; app accesses DB as owner via `DATABASE_URL`.
- Index every FK and every column used in filters/sorts.
- Never edit an applied migration; add a new one.

### §7.2 Tables (owner phase in brackets)

**Catalog [P01]**

| Table | Columns |
|-------|---------|
| `categories` | id, parent_id→categories (null), name, slug (unique), description, image_key, product_type text null (default for new products), size_chart_id→size_charts null (default), position int, is_active bool, seo_title, seo_description, timestamps |
| `products` | id, name, slug (unique), short_description, description (markdown), category_id→categories, brand, product_type text (key of `config.catalog.productTypes`), gender enum(`men`,`women`,`kids`,`unisex`) null, attributes jsonb (`{material:'Cotton',fit:'Regular',care:'Machine wash'}` — keys from product type), tax_class text null (overrides product type's class), hsn_code text null (overrides class HSN), size_chart_id→size_charts null, country_of_origin text, tags text[] (`non-returnable` blocks returns), status enum(`draft`,`active`,`archived`), is_featured bool, options jsonb `[{name:'Color',values:[{value:'Navy',swatch:'#1F2A44'}]},{name:'Size',values:[{value:'M'}]}]`, rating_avg numeric(2,1) default 0, rating_count int default 0, seo_title, seo_description, search_vector tsvector (generated: name A, brand+tags+option values+gender B, descriptions C; GIN), timestamps |
| `product_variants` | id, product_id→products (cascade), sku (unique), title (e.g. `Navy / M`), option_values jsonb `{Color:'Navy',Size:'M'}` (GIN), price int (selling price, tax-inclusive when `pricesIncludeTax`), compare_at_price int null (**MRP**), cost_price int null, stock int default 0, weight_grams int null, is_default bool, position int, timestamps |
| `product_images` | id, product_id→products (cascade), color text null (images per color value; null = all colors), storage_key, alt, position int, created_at |
| `size_charts` [P01 table, P03 UI] | id, name, product_type, unit enum(`in`,`cm`), columns text[] (e.g. `Size, Chest, Length, Shoulder`), rows jsonb (`string[][]`), image_key null, notes, timestamps |
| `inventory_movements` | id, variant_id→product_variants, delta int, reason enum(`initial`,`restock`,`sale`,`cancel`,`adjustment`,`return`), reference text null (order id), note, created_by text null, created_at |

> Every product has **≥1 variant**. Simple products have one `is_default` variant with `title='Default'`. Cart and orders always reference `variant_id`. Fashion products typically use options `Color` × `Size`; images attach to a color.

**Auth & customers [P02]**

| Table | Columns |
|-------|---------|
| `user` (Better Auth) | id text, name, email (unique), email_verified, image, **role** enum `user_role`(`customer`,`staff`,`admin`) default customer, **phone**, banned, ban_reason, ban_expires (admin plugin), timestamps |
| `session`, `account`, `verification` | Better Auth fields (`session.impersonated_by`; `account.password` = scrypt hash). Generated with `npx auth generate`, adapted in `src/db/schema/auth.ts` |
| `addresses` | id, user_id→user (cascade), label, full_name, phone (+91 mobile), line1, line2, landmark, city, state_code (GST state code, §18.2), postal_code (6-digit PIN for IN), country (ISO-2), gstin null (B2B), is_default_shipping, is_default_billing, timestamps. Partial unique indexes allow one default of each kind per user |

**Cart [P05]**

| Table | Columns |
|-------|---------|
| `carts` | id, user_id→user null (unique where not null), timestamps. Guest carts are addressed by the httpOnly `cart_id` cookie (30 days) |
| `cart_items` | id, cart_id→carts (cascade), variant_id→product_variants (cascade), quantity int (>0), seen_price int (price the shopper last saw), created_at; unique(cart_id, variant_id) |

On any new session (Better Auth `hooks.after`) the guest cart is moved into the user's: same variants are summed, capped by stock.

**Orders & payments [P06, P07]**

| Table | Columns |
|-------|---------|
| `orders` | id, order_number text unique (prefix + `order_number_seq`), checkout_attempt_id uuid unique (double submit), user_id→user null, cart_id→carts null, email, phone, status enum (§12), payment_status enum(`unpaid`,`pending`,`paid`,`failed`,`refunded`,`partially_refunded`), payment_provider text, currency, subtotal, discount_total, shipping_total, cod_fee, tax_total, cgst_total, sgst_total, igst_total, total, prices_include_tax bool, charge_taxes jsonb (tax on shipping + COD fee), coupon_code null, shipping_address jsonb (snapshot incl. state_code), billing_address jsonb, shipping_method jsonb `{id,label,amount,etaDays?}`, place_of_supply text (state code), seller_gstin text null, customer_gstin text null, invoice_number text unique null, invoiced_at null, customer_note, admin_note, expires_at null, placed_at, cancelled_at, timestamps |
| `order_items` | id, order_id→orders (cascade), product_id null (set null), variant_id null (set null), product_name, variant_title, color, size, sku, image_key, hsn_code, mrp, unit_price, quantity, discount_amount, taxable_value, tax_rate_bps, tax_amount, cgst, sgst, igst, line_total, created_at |
| `payments` | id, order_id→orders, provider, provider_ref (Razorpay order id), provider_payment_id null, amount, currency, status enum(`pending`,`succeeded`,`failed`,`refunded`,`partially_refunded`), refunded_amount int default 0, raw jsonb (widget payload), timestamps |
| `payment_events` | id text PK (provider event id), provider, type, received_at, processed_at — webhook idempotency |
| `document_sequences` [P06] | kind enum(`invoice`,`credit_note`), financial_year text (`26-27`), last_number int; PK(kind, financial_year) — gap-free numbering via row lock |
| `order_events` [P07] | id, order_id→orders, type enum(`status_changed`,`payment`,`shipment`,`refund`,`return`,`note`,`email`), from_status, to_status, message, actor_id text null (user id, `customer` for guests, null = system), metadata jsonb (`refundRef`), created_at (`clock_timestamp()`) |
| `shipments` [P07, P08] | id, order_id→orders, provider (`manual`/`shiprocket`), provider_shipment_id, provider_order_id, carrier, awb, tracking_url, label_key null (unused: labels are fetched on demand), status text (`ShipmentStatus`), tracking_events jsonb, pickup_scheduled_at, shipped_at, delivered_at, raw jsonb, timestamps |
| `credit_notes` [P07] | id, number unique, order_id→orders, return_request_id null, amount, taxable_value, tax_amount, cgst, sgst, igst, lines jsonb (reversed lines), reason, created_at |
| `return_requests` [P07⚑returns] | id, order_id→orders, user_id text null, type enum(`return`,`exchange`), status enum(`requested`,`approved`,`rejected`,`pickup_scheduled`,`received`,`refunded`,`exchanged`,`closed`), reason, comment, admin_note, image_keys text[] (private), refund_amount int null, refund_method enum(`original`,`bank`,`store_credit`) null, replacement_order_id→orders null, timestamps |
| `return_items` [P07⚑returns] | id, return_request_id→return_requests (cascade), order_item_id→order_items, quantity, exchange_variant_id→product_variants null |
| `integration_tokens` [P08] | provider text PK, token text, expires_at timestamptz, updated_at — cached API tokens (Shiprocket) |

**Engagement [P09]**

| Table | Columns |
|-------|---------|
| `wishlist_items` | id, user_id→user (cascade), product_id→products (cascade), created_at; unique(user_id, product_id) |
| `reviews` | id, product_id→products (cascade), user_id→user (cascade), order_id null (set null), rating smallint (1–5, check), title, body, fit enum(`runs_small`,`true_to_size`,`runs_large`) null, status enum(`pending`,`approved`,`rejected`), is_verified_purchase bool, timestamps; unique(product_id, user_id) |
| `back_in_stock_requests` | id, variant_id→product_variants (cascade), email, user_id text null, notified_at null (set when emailed; asking again clears it), created_at; unique(variant_id, email) |

**Marketing & content [P10]**

| Table | Columns |
|-------|---------|
| `coupons` | id, code (unique, uppercase), description, type enum(`percent`,`fixed`,`free_shipping`), value int, min_subtotal int null, max_discount int null, usage_limit int null, usage_limit_per_customer int null, used_count int default 0, applies_to enum(`all`,`categories`), category_ids uuid[], starts_at, ends_at, is_active, timestamps |
| `coupon_redemptions` | id, coupon_id→coupons (restrict), order_id→orders unique, user_id null, email, amount (saved), created_at |
| `newsletter_subscribers` | id, email unique, status enum(`pending`,`subscribed`,`unsubscribed`), token unique, confirmed_at, timestamps |
| `banners` | id, title, subtitle, image_key, cta_label, cta_href, position int, is_active, starts_at, ends_at, timestamps |
| `pages` | id, slug unique, title, body (markdown), is_published, show_in_footer, seo_title, seo_description, timestamps |

**Ops [P11, P12]**

| Table | Columns |
|-------|---------|
| `audit_logs` [P11] | id, actor_id text (no FK), action, entity_type, entity_id null, changes jsonb (trimmed input, secrets hidden), ip, created_at |
| `rate_limits` [P12] | key text PK, count int, window_start timestamptz |

---

## §8 Routes & Pages

Legend: 🔓 public · 👤 signed-in · 🛠 staff/admin · 👑 admin only · ⚑ feature flag

**Storefront `(shop)`**

| Route | Purpose | Phase |
|-------|---------|-------|
| `/` 🔓 | Home: banners⚑ or config hero, shop-by-gender tiles, featured categories, featured, new arrivals, best sellers | 04 |
| `/products` 🔓 | All products: filters (gender, product type, size, color, brand, price, discount %, in-stock), sort, pagination via searchParams; categories via category pages | 04 |
| `/categories/[...slug]` 🔓 | Category listing (same filters) + subcategories | 04 |
| `/products/[slug]` 🔓 | PDP: color-aware gallery, color swatches, size selector + size guide, MRP/price/% off "inclusive of all taxes", pincode delivery check, add to cart, details/attributes, seller & origin info, reviews⚑, related, recently viewed⚑, notify-me⚑ | 04 |
| `/search?q=` 🔓 | Full-text search results | 04 |
| `/cart` 🔓 | Cart page | 05 |
| `/checkout` 🔓/👤 | Checkout (guest only if `guestCheckout`) | 06 |
| `/checkout/success?order=` 🔓 | Confirmation (polls while payment pending) | 06 |
| `/orders/lookup` 🔓 | Guest order lookup / track order (number + email or phone) | 07 |
| `/orders/[number]` 🔓 (+ `/invoice`, `/credit-notes/[id]`, `/return`⚑) | Order view for its owner, or the browser that placed or looked it up; others are sent to lookup | 07 |
| `/wishlist` 👤⚑ | Wishlist | 09 |
| `/pages/[slug]` 🔓⚑ | CMS page (about, returns policy, privacy, terms, shipping, grievance) | 10 |
| `/contact` 🔓⚑ | Contact form (cmsPages) | 10 |
| `/newsletter/confirm`, `/newsletter/unsubscribe` 🔓⚑ | Double opt-in / unsubscribe | 10 |

**Auth `(auth)`:** `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/verify-email` [02]

**Account `/account` 👤:** `/account` (profile), `/account/addresses`, `/account/orders`, `/account/orders/[number]`, `/account/returns`⚑ (list), `/account/security` [02, 07]; `/account/wishlist`⚑ redirects to `/wishlist` [09]

**Admin `/admin` 🛠**

| Route | Phase |
|-------|-------|
| `/admin` dashboard | 03 (shell), 11 (KPIs) |
| `/admin/products`, `/new`, `/[id]` | 03 |
| `/admin/categories`, `/new`, `/[id]` | 03 |
| `/admin/size-charts`, `/new`, `/[id]` | 03 |
| `/admin/inventory` | 03 |
| `/admin/orders`, `/[id]`, `/[id]/invoice` (GST tax invoice), `/[id]/packing-slip`, `/[id]/credit-notes/[noteId]` | 07 |
| `/admin/returns`⚑, `/[id]` | 07 |
| `/admin/shipments` (AWB, labels, pickup, tracking) | 08 |
| `/admin/customers` 👑, `/[id]` | 07 |
| `/admin/reviews` ⚑ | 09 |
| `/admin/coupons` 👑⚑, `/admin/banners`⚑, `/admin/pages`⚑, `/admin/newsletter`⚑ | 10 |
| `/admin/reports` 🛠, `/admin/reports/gst` 👑 | 11 |
| `/admin/products/import` (CSV) 🛠 | 11 |
| `/admin/audit-log` 👑, `/admin/settings` 👑 (read-only config + provider health) | 11 |

**API `/api`**

| Route | Purpose | Phase |
|-------|---------|-------|
| `/api/auth/[...all]` | Better Auth handler | 02 |
| `/api/health` | DB + storage + email provider check (no secrets in output) | 01 |
| `/api/search/suggest?q=` | Header search suggestions | 04 |
| `/api/shipping/serviceability?pincode=` | PDP/checkout delivery check via `getShipping()` | 04 (manual), 08 (Shiprocket) |
| `/api/webhooks/[provider]` | Payment webhooks → `getPayment(provider).parseWebhook()` (`razorpay`) | 06 |
| `/api/webhooks/shipping` | Courier tracking webhook → `getShipping().parseWebhook()` (path may not contain `shiprocket`/`sr`/`kr`) | 08 |
| `/api/admin/shipments/label?ids=` 🔐staff | Redirect to the courier's label PDF | 08 |
| `/api/admin/export/[report]` 🔐staff (GST: admin) | CSV: sales reports, GST sections, products | 11 |
| `/api/cron/expire-orders` | Cancel expired `pending_payment` orders, restock (Bearer `CRON_SECRET`) | 06 |
| `/api/cron/sync-shipments` | Poll tracking for active shipments (webhook fallback) | 08 |
| `/api/cron/cleanup` | Delete stale guest carts (>30d), old rate-limit rows | 12 |

---

## §9 Server Actions & Data Access Conventions

- **Reads:** Server Components call `service.ts` functions directly (`import 'server-only'` at top of every service).
- **Mutations:** Client/forms call server actions in `actions.ts`, always created with `defineAction`.
- **Route handlers** only for: auth, webhooks, cron, health, search suggestions, external callbacks.

```ts
// src/lib/action.ts (shape)
export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

export function defineAction<S extends z.ZodTypeAny, T>(
  opts: { schema: S; auth?: 'public' | 'user' | Role[]; feature?: FeatureFlag; rateLimit?: { key: string; limit: number; windowSec: number } },
  handler: (input: z.infer<S>, ctx: { session: Session | null; user: User | null }) => Promise<T>,
): (input: unknown) => Promise<ActionResult<T>>;
```

`defineAction` order: feature check → auth/role check → rate limit → Zod `safeParse` (→ `fieldErrors`) → handler → audit → map `AppError` to `{ok:false}`; unknown errors are logged and return a generic message. Default `auth` is `'user'` (secure by default; public must be explicit).

**Audit:** role-restricted actions (`auth: Role[]`) must pass `audit: { action, entityType, partial? } | false` (type error otherwise). After success an `audit_logs` row records actor, IP, entity id and the trimmed input; `partial` also records failures. A failed audit write never fails the action.

```ts
// src/modules/catalog/actions.ts
'use server';
export const updateProduct = defineAction(
  { schema: updateProductSchema, auth: ['admin', 'staff'] },
  async (input, { user }) => {
    const product = await catalogService.updateProduct(input, user!.id);
    revalidateTag(tags.product(product.id));
    return { id: product.id };
  },
);
```

**Service rules:** pure business logic; accept plain typed input; throw `AppError` subclasses; use `db.transaction()` for multi-table writes; never call `revalidate*` (actions do).

**Pagination:** `Paginated<T> = { items: T[]; total: number; page: number; pageSize: number }`; list params come from URL `searchParams`, parsed with Zod.

---

## §10 Auth & Roles

- Better Auth (1.7) with Drizzle adapter; plugins: `admin` (roles via access control in `modules/auth/roles.ts`, ban), `nextCookies`, built-in rate limiting. Email+password; email verification required (configurable); password reset revokes sessions; optional Google OAuth via `config.auth.methods`.
- Helpers in `src/modules/auth/session.ts`: `getSession()` (request-time, once per request), `requireUser()` (redirects to `/sign-in?next=`), `requireRole(roles)` (`forbidden()` → 403 page).
- `proxy.ts` does **optimistic** cookie-presence redirects for `/account/*` and `/admin/*`. Real checks happen in layouts, pages **and** every action (`defineAction`).
- `next` redirect params go through `safeNextPath()` (same-site paths only).
- Sign-up of an existing email returns a fake user identical to a new one (no account enumeration).
- Role matrix:

| Capability | customer | staff | admin |
|------------|:--:|:--:|:--:|
| Storefront, own account/orders | ✓ | ✓ | ✓ |
| Admin: products, categories, size charts, inventory, orders, shipments, returns, reviews, banners, pages | | ✓ | ✓ |
| Admin: customers, roles, coupons, newsletter export, GST reports, audit log, settings | | | ✓ |
| Refunds, credit notes | | | ✓ |

- First admin is created by `pnpm run setup` / `pnpm create-admin` from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

---

## §11 Pricing, Checkout & Payments Flow

### §11.1 Pricing engine (pure, unit-tested)
`src/modules/checkout/pricing.ts` — composes `src/modules/tax/engine.ts` (§18.3). No DB access.

```ts
calculateTotals({ lines, shipping: { amount, freeOver? }, discount?, paymentMethod, placeOfSupply?, config }) => {
  lines: [{ ...line, taxClass, hsnCode, discountAmount, taxableValue, rateBps, taxAmount, cgst, sgst, igst, lineTotal }],
  mrpTotal, subtotal, discountTotal, shippingTotal, codFee, taxTotal, cgstTotal, sgstTotal, igstTotal, total,
  shippingTax, codFeeTax: { taxableValue, rateBps, taxAmount, cgst, sgst, igst, lineTotal },
}
```
Steps:
1. `subtotal` = Σ unitPrice × qty (prices as listed; inclusive if `pricesIncludeTax`).
2. `discount` (coupons⚑) capped at `maxDiscount` and the eligible subtotal, **allocated to lines pro-rata** (largest-remainder so the sum is exact).
3. Per line: tax engine on (line amount − line discount); the slab is chosen on the net value of one unit.
4. Shipping: flat method amount or provider quote; 0 if `freeOver` ≤ discounted subtotal (`shippingCharge`) or coupon `free_shipping`. Taxed per `gst.shippingTax`.
5. COD fee (`payments.cod.fee`) if method = COD; taxed like shipping.
6. `total` = Σ line totals of items, shipping and COD fee (equals amounts when inclusive; taxable + tax when exclusive).

All integer paise; round half-up per line. **Server always recomputes; client totals are display-only** — the form sends `expectedTotal` and the order is refused if the real total differs. `placeOfSupply` = shipping address `state_code`; before an address is chosen, preview assumes intra-state.

**Coupons** (⚑ `coupons`, `modules/coupons`): `applyCouponAction` checks the code and stores it in the httpOnly cookie `checkout_coupon`. `getQuote` and `placeOrder` re-run `validateCoupon` (active, dates, total and per-customer limits, minimum subtotal, category scope incl. subcategories) and pass the discount to `calculateTotals`. The order transaction calls `redeemCoupon` (conditional `used_count` update, then a redemption row) and sets `orders.coupon_code`; cancelling the order calls `releaseCoupon`. Returns don't give the use back.

### §11.2 Place order sequence

```mermaid
sequenceDiagram
  participant U as Browser
  participant A as placeOrderAction
  participant DB as Postgres
  participant R as Razorpay
  U->>A: submit checkout form (attemptId, expectedTotal)
  A->>DB: cancel earlier pending order of this cart; validate cart, PIN, COD rules
  A->>A: calculateTotals()
  A->>DB: TX: order(pending_payment) + items (tax snapshot) + payment, decrement stock (WHERE stock >= qty)
  alt Razorpay
    A->>R: create Razorpay Order (amount paise, receipt = order number)
    A->>DB: payments.provider_ref + widget payload
    A-->>U: redirect /checkout/success?order=…&pay=1
    U->>R: Checkout.js (UPI / card / netbanking / wallet)
    R-->>U: handler(payment_id, order_id, signature)
    U->>A: confirmRazorpayPaymentAction → HMAC check → confirmed, paid
    R->>DB: webhook payment.captured / order.paid (idempotent, same result)
  else COD
    A->>DB: confirmed, payment_status pending
    A-->>U: redirect /checkout/success?order=…
  end
```

- Stock decrement: `UPDATE … SET stock = stock - $qty WHERE id = $id AND stock >= $qty` (`decrementIfAvailable`; condition skipped with `allowBackorder`); 0 rows → abort TX with `OutOfStockError`.
- On `confirmed`: invoice number issued once (§18.4), ordered quantities removed from the cart (not before, so cancelling needs no restore), emails sent after commit.
- `expires_at = now + pendingOrderTtlMinutes`; the cron cancels expired orders and restocks. Dismissing the widget leaves the order pending with "Retry payment"/"Cancel order"; `/checkout` sends the buyer back to it (it holds the stock).
- COD allowed only if `payments.cod.enabled`, total within `minOrderValue..maxOrderValue`, and shipping reports `codAvailable` for the PIN.
- Webhooks: verify signature → insert `payment_events` → apply unless `processed_at` is set → mark processed. Client verification and webhook are idempotent on order state. A payment arriving for a cancelled order is marked paid and logged for a manual refund (P07).
- A signed `order_access` cookie lets guests see their order; signed-in buyers see their own orders.

---

## §12 Order Lifecycle

```mermaid
stateDiagram-v2
  [*] --> pending_payment
  pending_payment --> confirmed: payment succeeded / COD placed
  pending_payment --> cancelled: expired / failed / customer cancelled at provider
  confirmed --> processing
  confirmed --> cancelled
  processing --> shipped
  processing --> cancelled
  shipped --> delivered
  delivered --> refunded
  cancelled --> [*]
  refunded --> [*]
  delivered --> [*]
```

- Transition table lives in `src/modules/orders/state.ts` (`canTransition(from, to)`), unit-tested. All status changes go through `transition()` in `orders/service.ts` (row lock; no-op if already there), which writes `order_events` (with actor), issues the invoice, restocks on cancel, updates the cart and emails the buyer after commit. Refunds live in `orders/refunds.ts`.
- Cancelling a paid order refunds it (admin only; buyer self-cancel refunds automatically). A payment arriving for a cancelled order is refunded automatically.
- Partial refunds keep status, set `payment_status = partially_refunded`.
- COD: admin marks paid (`payment_status: pending → paid`), typically at delivery (or automatically when Shiprocket reports COD remitted — out of scope v1).
- Shipping provider status: picked up / in transit / out for delivery ⇒ order `shipped` (buyer emailed); `delivered` ⇒ order `delivered` (P08). `rto` (return to origin) ⇒ order event + admin email; admin then cancels/refunds.
- Courier booking moves `confirmed → processing` (so buyers can no longer self-cancel); cancelling an order cancels its booking.
- Every refund creates a **credit note** (§18.4).

### §12.1 Returns & exchanges (⚑ `returns`)

```mermaid
stateDiagram-v2
  [*] --> requested
  requested --> approved
  requested --> rejected
  approved --> pickup_scheduled
  pickup_scheduled --> received
  approved --> received: customer self-ships
  received --> refunded: type=return
  received --> exchanged: type=exchange (new zero-value order for replacement variant)
  refunded --> closed
  exchanged --> closed
  rejected --> [*]
  closed --> [*]
```

- Eligible: order `delivered`, within `featureOptions.returns.windowDays` of `delivered_at` (IST days), product not tagged `nonReturnableTag`, quantity ≤ delivered − already returned.
- Exchange = same product, different size/color at the same price, stock reserved at approval. On receipt, a linked replacement order (total 0, `payment_provider = 'exchange'`, `confirmed`, no invoice) is created; it can be shipped and cancelled but not returned.
- Refund for prepaid → payment adapter `refund`; for COD → `bank` (manual, admin records UTR) or `store_credit` (future). Restock on `received`.
- Transition map in `src/modules/returns/state.ts`, tested like orders.

---

## §13 Design System & UI

- **Look:** clean, modern, image-first. Generous whitespace, 4/8px spacing scale, max content width 1280px.
- **Tokens:** CSS variables from `config.theme` (`--primary`, `--primary-foreground`, `--brand-accent`, `--brand-accent-foreground`, `--radius`) built by `lib/color.ts` + shadcn neutral palette (`--accent` = neutral hover); dark mode via `next-themes` when `theme.darkMode`.
- **Forms:** shadcn `field` + react-hook-form `Controller` (shadcn 4 has no `form` component).
- **Fonts:** `src/config/fonts.ts` maps keys (`inter`, `poppins`, `manrope`, `dm-sans`) to `next/font/google` instances (next/font needs static calls).
- **Breakpoints:** mobile-first; product grid 2 cols (mobile) → 3 (md) → 4 (lg).
- **Storefront components:** `Header` (logo, gender/category nav, search, account, wishlist⚑, cart badge), `MobileNav` (Sheet), `Footer` (incl. legal: business name, grievance officer), `ProductCard` (image swaps to 2nd image on hover, color dots, MRP strike + % off), `ProductGrid`, `Price` (selling price, MRP strikethrough, `% off`, "Inclusive of all taxes" when `pricesIncludeTax`), `ColorSwatches`, `SizeSelector` (buttons; out-of-stock sizes struck through), `SizeGuideDialog` (size chart table + image), `PincodeChecker`, `Breadcrumbs`, `EmptyState`, `Pagination`, `FilterSidebar` (Sheet on mobile; chips/swatches/checkboxes), `SortSelect`; catalog module: `ProductDetails` (quantity, "Only N left"), `Gallery`, `HeaderSearch`. Later: `CartDrawer`, `Rating`⚑.
- **Admin components:** `AdminShell` (sidebar from registry, topbar, mobile sheet), `PageHeader`, `DataTable` (server-driven search/filters/sort/pagination via URL, bulk selection), `FormSection`, `ImageUploader` (drag/arrow reorder, alt text, color tag; stores keys), `ConfirmDialog`, `StatusBadge`, `KpiCard`, `Chart` (P11). Catalog-specific: `VariantEditor` (Color × Size stock matrix + variant table), `SizeChartEditor`.
- **Documents:** printable `InvoiceDocument` / `CreditNoteDocument` / `PackingSlip` (A4, `@media print`), shared by admin and customer views.
- **Formatting:** money only via `formatMoney` (₹, Indian digit grouping); dates only via `formatDate`/`formatDateTime` (IST, e.g. `29 Dec 2026, 4:30 pm`).
- **States:** every data view has loading (skeleton), empty, and error states. Toasts (sonner) for action results.
- **Accessibility:** WCAG 2.1 AA, visible focus, labels on all inputs, alt text required on product images (admin enforces).

---

## §14 Caching & Performance

- Cache tags defined only in `src/lib/cache-tags.ts`: `catalog`, `product:<id>`, `category:<id>`, `size-chart:<id>`, `banners`, `pages`, `page:<slug>`.
- Storefront reads are cached with tags: `'use cache'` wrappers (`modules/catalog/storefront-cache.ts`, `cacheLife('hours')`), called only at request time so builds need no database. Every admin mutation expires the matching tags in the action (`updateTag`, which also refreshes the admin page). Catalog mutations always expire `catalog`.
- Cart, checkout, account, admin: dynamic, uncached.
- Images: `next/image` with `remotePatterns` from the active storage adapter's `publicHost`; uploads converted to WebP via `sharp`, max 2000px.
- Targets: Lighthouse ≥ 90 (performance, a11y, SEO) on home, PLP, PDP. Measured at P12: a11y 100, SEO 92–100, mobile performance 87–93; trimming Zod/react-hook-form/config from the client bundle is the remaining step.
- `experimental.inlineCss` stays off: it repeats the whole stylesheet in every page's HTML and RSC payload.

---

## §15 Security

Details and how-to: [docs/specs/security.md](docs/specs/security.md). Review findings (open ones too): [docs/security-review.md](docs/security-review.md).

- Zod validation on every action input and route handler input.
- Authorization in `defineAction` + layouts; never trust middleware alone.
- Secrets only in env, read only through `src/config/env.ts` (`server-only`).
- RLS enabled on all tables (no policies). `scripts/doctor.ts` fails if any table lacks RLS.
- Uploads: allow-list MIME (`image/jpeg|png|webp|avif`), max 5 MB, verify magic bytes with `sharp` metadata, re-encode, random UUID keys.
- Webhooks: signature verification in adapter (Razorpay `X-Razorpay-Signature` HMAC-SHA256 of raw body; Shiprocket `x-api-key` token compared in constant time); replays are harmless (payments: `payment_events`; tracking: row lock + forward-only status).
- Razorpay client callback: verify `HMAC_SHA256(razorpay_order_id + "|" + razorpay_payment_id, KEY_SECRET)` with `timingSafeEqual`; amount re-checked against our order.
- Cron routes: `Authorization: Bearer ${CRON_SECRET}` (required in production).
- Rate limits (`lib/rate-limit.ts`, Postgres counters): contact, newsletter, review, back-in-stock, return request, place order, order lookup, pincode, search suggest. Sign-in/up: Better Auth, database storage. Client IP = the trusted proxy's `x-forwarded-for` entry (`TRUSTED_PROXY_HOPS`).
- Security headers (`config/security-headers.ts` via `next.config.ts`): static CSP (PPR rules out nonces, so `script-src` allows `'unsafe-inline'`), HSTS, nosniff, `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy; no `X-Powered-By`.
- Logs never contain query parameters or user input from errors (`lib/redact.ts`, applied in `logger` and to `console.error`/`warn`).
- Email verification does not sign the visitor in (stops pre-account takeover).
- Markdown rendered with sanitization (`rehype-sanitize`); no `dangerouslySetInnerHTML` except JSON-LD.
- Order lookup / success page require order number **and** matching email or session ownership.
- Dependabot (`.github/dependabot.yml`); GitHub secret scanning is enabled in repository settings by the owner.

---

## §16 Testing & Quality Gates

| Layer | Tool | What |
|-------|------|------|
| Unit | Vitest | tax engine (GST slabs, inclusive/exclusive, CGST/SGST/IGST split), pricing, order & return state machines, money, datetime (IST, FY), India validators (PIN, mobile, GSTIN checksum), amount-in-words, schemas, config validation |
| Integration | Vitest + test Postgres | services (catalog, cart, checkout, orders, returns, invoice numbering under concurrency) |
| Contract | Vitest | every adapter vs its port suite (§6.5) |
| E2E | Playwright + axe (`tests/e2e/`) | browse/search filters, PDP, cart merge, guest COD → ship → lookup → exchange, GST split, admin product, features off, axe + keyboard; fails on CSP violations or page errors |

How to run and write them: [docs/specs/testing.md](docs/specs/testing.md).

**Definition of done for any task:** `pnpm lint && pnpm typecheck && pnpm test` pass; `pnpm build` passes at phase end; docs updated per AGENTS.md §Doc protocol; new reusable code listed in §19.

Test DB: the dev Supabase project from `.env` is disposable (`pnpm db:reset` with `ALLOW_DB_RESET=true`); integration tests use `TEST_DATABASE_URL` if set, else skip. Local alternative: `docker compose up db`.

---

## §17 Decision Log

| # | Date | Decision | Reason |
|---|------|----------|--------|
| D1 | 2026-12-29 | Project name **ShopNest** | Placeholder brand; changeable in `site.config.ts` |
| D2 | 2026-12-29 | Ports & adapters for storage/payment/email (not parallel modules) | One business code path; add cloud = add one file |
| D3 | 2026-12-29 | Drizzle + plain Postgres; no Supabase JS for data | DB portable to Cloud SQL/RDS by URL change |
| D4 | 2026-12-29 | Better Auth instead of Supabase Auth | User data stays in our Postgres → no auth migration on cloud switch |
| D5 | 2026-12-29 | Store storage keys, not URLs | Provider switch = copy files, no DB rewrite |
| D6 | 2026-12-29 | Money as integer minor units | No float errors |
| D7 | 2026-12-29 | Every product has ≥1 variant | One code path for cart/orders/stock |
| D8 | 2026-12-29 | Optional-feature tables always migrated | Linear migrations; flags only hide UI/actions |
| D9 | 2026-12-29 | Branding/settings in `site.config.ts` (file), not DB | Simple, versioned, type-safe; admin settings page is read-only |
| D10 | 2026-12-29 | ~~Stripe + COD first; Razorpay in P13~~ → superseded by D11 | — |
| D11 | 2026-12-29 | India launch: **Razorpay + COD in P06** (each toggled in `config.payments`); Stripe moved to P14 | Target market India; UPI/netbanking needed |
| D12 | 2026-12-29 | Localization block (`country`, `currency`, `locale`, `timezone`) — INR / en-IN / Asia/Kolkata | IST everywhere for display, reports, financial year |
| D13 | 2026-12-29 | Tax as a module with `mode: gst \| simple \| none`; GST classes + price-slabs in config | GST rates change (e.g. 2025 rationalisation) → edit config, not code |
| D14 | 2026-12-29 | Prices GST-inclusive by default (`pricesIncludeTax: true`); `compare_at_price` = MRP | Indian retail convention (MRP inclusive of all taxes) |
| D15 | 2026-12-29 | `ShippingProvider` port; `manual` default, Shiprocket adapter in new **P08**, disabled until `providers.shipping = 'shiprocket'` | Courier aggregator optional; manual AWB works day one |
| D16 | 2026-12-29 | Phases renumbered: old 08–13 → 09–14 | Inserted P08 Shipping (Shiprocket) |
| D17 | 2026-12-29 | Fashion catalog: product types (apparel/footwear/accessories) in config; Color × Size variants; images per color; size charts table | Clothing & shoe store launch |
| D18 | 2026-12-29 | Invoice/credit-note numbers per Indian FY via `document_sequences` row lock, ≤ 16 chars | GST invoice rules; gap-free |
| D19 | 2026-12-29 | Returns & exchanges as optional module (`returns`) in P07 | Size exchanges are core to fashion in India |
| D20 | 2026-12-29 | Shared Code Catalog (§19) + rule of two | Avoid duplicate helpers; cheap discovery for AI |
| D21 | 2026-12-29 | Next.js 16 with **Cache Components** (template default) | Static shell + streaming fits storefront; P04 caches with `'use cache'` + `cacheTag` |
| D22 | 2026-12-29 | shadcn 4: `cn` package instead of clsx + tailwind-merge; `field` instead of `form` | Current shadcn output; `cn` is shadcn's own package |
| D23 | 2026-12-29 | Brand accent is `--brand-accent`, not shadcn `--accent` | `--accent` colors every menu/hover surface |
| D24 | 2026-12-29 | Env rules split into pure `env-schema.ts` + `env.ts`; checked in `instrumentation.ts` | Testable; fails at server start |
| D25 | 2026-12-29 | `site.logo.showName`; SEO titles and logo alt derive from `site.name` | Rename without touching other keys or files |
| D26 | 2026-12-29 | `invoicePrefix` limited to 2 chars | Credit note `<prefix>C/YY-YY/000000` must be ≤ 16 |
| D27 | 2026-12-29 | Implementation specs in `docs/specs/` | Future agents find what is built without reading the code |
| D28 | 2026-12-29 | `agentRules` / `agentUpgrade` off in `next.config.ts` | Tooling must not rewrite `AGENTS.md` |
| D29 | 2026-12-29 | `ensureBuckets({ dryRun })` returns missing buckets | doctor/health can check without creating |
| D30 | 2026-12-29 | Adapter factories take options; only `index.ts` reads `env` | Contract tests run without a full `.env` |
| D31 | 2026-12-29 | `public.immutable_array_to_string` for generated `search_vector` | `array_to_string` is not IMMUTABLE |
| D32 | 2026-12-29 | `db:reset` drops tables/types/sequences, not the `public` schema | Keeps Supabase role grants |
| D33 | 2026-12-29 | Scripts via `tsx` + `tsconfig.scripts.json`; `process.loadEnvFile` (no dotenv) | Stubs `server-only`; fewer deps |
| D34 | 2026-12-29 | Env not validated during `next build`; validated at server start | Builds don't need runtime secrets |
| D35 | 2026-12-29 | `react-email` package only | `@react-email/components` is deprecated |
| D36 | 2026-12-29 | Razorpay disabled and email `console` until credentials exist | Owner has no keys yet; enable in `site.config.ts` |
| D37 | 2026-12-29 | Custom Better Auth roles (`staff`) via `createAccessControl` | Admin plugin only knows `user`/`admin` by default |
| D38 | 2026-12-29 | `authInterrupts` + `forbidden()` for wrong-role pages | 403 page without redirects |
| D39 | 2026-12-29 | `useActionForm`, `SubmitButton`, `ConfirmDialog` built in P02 | Account forms needed them first; P03 reuses |
| D40 | 2026-12-29 | `getSession` awaits `connection()`; account pages have their own Suspense | Partial prefetching forbids DB work and needs per-page boundaries |
| D41 | 2026-12-29 | Schema generated with `npx auth` (`@better-auth/cli` is deprecated) | Supported tool |
| D42 | 2026-12-29 | Existing variant stock changes only via inventory adjustments | Stale product forms can't overwrite stock sold meanwhile; every change has a reason |
| D43 | 2026-12-29 | "Sold" = stock movement with an order `reference` | Blocks deleting ordered products before the orders tables exist |
| D44 | 2026-12-29 | `serverActions.bodySizeLimit: '6mb'` | Image uploads (≤5 MB) go through actions |
| D45 | 2026-12-29 | Duplicated products share image files | No copy step; files are deleted only when unreferenced |
| D46 | 2026-12-29 | `react-markdown` + `rehype-sanitize` for descriptions | Safe rendering without raw HTML; reused by CMS pages |
| D47 | 2026-12-29 | Search: prefix `to_tsquery` over a vector with colors/sizes/gender (not `websearch_to_tsquery`) | "navy shirt", partial words and plurals must work with the `simple` dictionary |
| D48 | 2026-12-29 | Storefront reads split: `storefront.ts` (queries) + `storefront-cache.ts` (`use cache`) | Testable without Next; no DB at build |
| D49 | 2026-12-29 | Missing products: not-found UI + `noindex`, HTTP 200 | Cache Components streams the shell first |
| D50 | 2026-12-29 | `inlineCss` and system-font ₹ | Removes a render-blocking request and an 85 KB font file |
| D51 | 2026-12-29 | `shipping.methods[].etaDays`; shipping port has serviceability + rates until P07 | Delivery estimate without parsing labels; no dead adapter methods |
| D52 | 2026-12-29 | Gender filter includes unisex; "Best sellers" hidden until sales exist | Expected shopping behaviour; avoids a duplicate row |
| D53 | 2026-12-29 | Guest cart merged in Better Auth `hooks.after` (not lazily) | Covers password, Google and verification sign-ins without writing during page renders |
| D54 | 2026-12-29 | `cart_items.seen_price` | "Price changed" warnings without price snapshots elsewhere |
| D55 | 2026-12-29 | Cart actions call `refresh()`; UI uses `useOptimistic` over the server cart | One source of truth, automatic rollback |
| D56 | 2026-12-29 | Checkout button disabled until P06; `QuantityStepper` shared (PDP + cart) | No dead link; rule of two |
| D57 | 2026-12-29 | Payment port: no line items/return URLs, events keyed by `providerRef` only | Only Razorpay + COD exist; Stripe (P14) adds what it needs |
| D58 | 2026-12-29 | Razorpay via REST `fetch`, no SDK | Three calls and two HMACs don't need a dependency |
| D59 | 2026-12-29 | Online payment opens on the order page, not on `/checkout`; no `/checkout/cancel` route | One place for pay, retry, cancel and refresh; a GET cancel URL is only needed for redirect gateways |
| D60 | 2026-12-29 | Cart emptied (ordered quantities) on confirmation, not on placement | Cancel/expiry need no cart restore |
| D61 | 2026-12-29 | Checkout sends `expectedTotal`; mismatch refuses the order | Buyer is never charged a price they didn't see |
| D62 | 2026-12-29 | A cart with an unpaid order is sent to that order from `/checkout` | Its reservation would otherwise show the items as sold out |
| D63 | 2026-12-29 | Refunds run under the order row lock with a gateway idempotency key | No double refunds from two clicks or a timeout retry |
| D64 | 2026-12-29 | No `track()` in the shipping port until P08 | Manual shipping has nothing to poll |
| D65 | 2026-12-29 | Return photos per request, not per item | Simpler form; one photo set explains the problem |
| D66 | 2026-12-29 | One `OrderUpdate` email template for shipped, delivered, cancelled, refunded and returns | Same layout; only text differs |
| D67 | 2026-12-29 | Exchange replacement orders are created `confirmed` without an invoice and aren't returnable | Zero value; a second exchange is handled by hand |
| D68 | 2026-12-29 | Admins can't change their own role | The last admin can never be removed |
| D69 | 2026-12-29 | Integration test files run one at a time | They share one database and restore invoice counters |
| D70 | 2026-12-29 | Courier webhook is `/api/webhooks/shipping` (no `[provider]`) | Shiprocket rejects URLs containing `shiprocket`, `sr` or `kr` |
| D71 | 2026-12-29 | No webhook-event table for tracking: row lock, scan dedupe, forward-only status | Updates repeat and arrive out of order; same result either way |
| D72 | 2026-12-29 | Port has `automated`; UI and services branch on it, not on the vendor id | Another courier aggregator needs no business-code changes |
| D73 | 2026-12-29 | Staff can still type tracking for a parcel when a courier service is on | Unserviceable PINs or courier outages must not block shipping |
| D74 | 2026-12-29 | Courier API errors at checkout fall back to flat rates | An outage never blocks sales |
| D75 | 2026-12-29 | Live quotes: preferred, cheapest, fastest; only the preferred gets the first method's `freeOver` | Keeps checkout short and the free-delivery promise |
| D76 | 2026-12-29 | COD orders send the order total as Shiprocket `sub_total` | The courier collects exactly what the buyer owes |
| D77 | 2026-12-29 | Labels aren't stored; fetched on demand | No file copies to keep in sync; Shiprocket hosts them |
| D78 | 2026-12-29 | Back-in-stock emails go to every unnotified request of an in-stock variant (no 0→>0 detection) | Claiming rows makes it exactly-once and also covers missed restocks |
| D79 | 2026-12-29 | Wishlist state is a promise from the shop layout, read by each heart | Product cards stay cached and shared |
| D80 | 2026-12-29 | Recently viewed cards come from a public server action | Ids exist only in the browser |
| D81 | 2026-12-29 | Reviewers are shown as "First L." | Don't expose full names |
| D82 | 2026-12-29 | The coupon code lives in an httpOnly cookie and is re-checked on every quote and order | Works for guests; the client can't set a discount |
| D83 | 2026-12-29 | Coupon uses are taken by a conditional update inside the order TX, before the per-customer check | The row lock makes both limits race-safe |
| D84 | 2026-12-29 | Only cancellation returns a coupon use | A returned order still used the offer |
| D85 | 2026-12-29 | Newsletter confirm/unsubscribe need a button press | Mail scanners open links |
| D86 | 2026-12-29 | Banners are cached; their dates are checked per request | Schedules take effect on time without a cron |
| D87 | 2026-12-29 | CMS page templates are seeded by slug (`db:seed`), not migrated | Content belongs to the store owner |
| D88 | 2026-12-29 | Sales = money collected for orders placed in the range, minus their credit notes | Same total on the dashboard and every report; never negative for a period |
| D89 | 2026-12-29 | Role actions must declare `audit` (type-checked) | Nothing admin can change goes unrecorded by mistake |
| D90 | 2026-12-29 | Sales reports are for staff and admin, GST reports admin only; CSV built in memory | Reports are small aggregates |
| D91 | 2026-12-29 | GST report treats never-paid cancelled invoices as cancelled documents | No credit note exists for them |
| D92 | 2026-12-29 | CSV import never deletes, needs every column, and changes stock only when edited and unchanged since export (`exported_stock`) | Safe round trips; an old file can't undo sales |
| D93 | 2026-12-29 | postgres-js `max_pipeline: 1` | Pipelined queries hang on Supabase's transaction pooler |
| D94 | 2026-12-29 | Email verification no longer signs the visitor in | A verification link sent to a victim would leave the attacker's password working |
| D95 | 2026-12-29 | Errors are redacted (`lib/redact.ts`) before logging and audit | Drizzle errors include query parameters (personal data) |
| D96 | 2026-12-29 | Rate limits are fixed-window counters in Postgres (own table + Better Auth's) | Works across serverless instances without a new service |
| D97 | 2026-12-29 | Client IP is the entry added by the trusted proxy, not the first `x-forwarded-for` value | The first value can be spoofed off Vercel |
| D98 | 2026-12-29 | Static CSP with `script-src 'unsafe-inline'`; Zod runs `jitless` in the browser | Nonces need fully dynamic pages (no PPR); Zod's JIT needs eval |
| D99 | 2026-12-29 | `inlineCss` off; fonts use `display: 'optional'` | Inline CSS was repeated 4× per page; a late font swap delayed the largest paint |
| D100 | 2026-12-29 | Lighthouse ≥ 90 not fully met on PLP/PDP (87–93); bundle trim deferred | Needs build-time config injection and lazy forms; owner chose to defer |
| D101 | 2026-12-29 | E2E runs against a seeded Postgres with local storage in CI (flags edited with `sed`); remote DBs need `E2E_ALLOW_REMOTE_DB=true` | No Supabase project in CI; protects production data |
| D102 | 2026-12-29 | Phase 13 delivered as one guide for Vercel + Supabase; Docker and migration workflow not built | Owner isn't deploying now and won't use other hosts |

---

## §18 India Localization & GST

### §18.1 Localization
- `config.localization`: `country 'IN'`, `currency 'INR'`, `locale 'en-IN'`, `timezone 'Asia/Kolkata'`.
- DB stores `timestamptz` (UTC). **Display** only via `src/lib/datetime.ts` (`formatDate`, `formatDateTime`, `formatRelative`) using `Intl.DateTimeFormat(locale, { timeZone })` — never `toLocaleString()` without tz (servers run in UTC).
- **Day boundaries** (reports, "today", return windows) computed in IST: SQL `date_trunc('day', created_at AT TIME ZONE 'Asia/Kolkata')`; helper `startOfDayInTz(date)`.
- **Financial year** April–March in IST: `financialYear(date) → '26-27'`.
- Cron schedules in `vercel.json` are UTC (IST = UTC+5:30); comment the IST time next to each.
- Money: paise; `formatMoney(4900)` → `₹49.00`, Indian grouping `₹1,23,456.00`. Option `{ hideZeroDecimals: true }` for listings (`₹999`).

### §18.2 Indian reference data & validation (`src/lib/india/`)
- `states.ts`: `INDIAN_STATES` = 28 states + 8 UTs `{ gstCode: '29', iso: 'KA', name: 'Karnataka', type: 'state' | 'ut' }`; `getStateByGstCode()`. Addresses store `state_code` = GST code.
- `validators.ts` (Zod): `pincodeSchema` `^[1-9][0-9]{5}$`; `indianMobileSchema` accepts `98765 43210`, `+91…`, `0…` → normalizes to `+919876543210` (`^[6-9]\d{9}$`); `gstinSchema` `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$` + mod-36 checksum + first two digits must be a valid state code.
- `words.ts`: `amountInWordsINR(paise)` → `Rupees One Lakh Twenty-Three Thousand Four Hundred Fifty-Six and Fifty Paise Only` (lakh/crore system) for invoices.

### §18.3 Tax engine (`src/modules/tax/`)
Pure functions, no DB. `engine.ts` exports `isGstCharged(config)`, `resolveTaxClass(product, config)`, `calculateLineTax({ unitPrice, quantity, discountAmount, taxClass, placeOfSupply, config })`, `splitGst(taxPaise, intraState)`, `calculateChargeTax({ amount, lineRates, placeOfSupply, config })` (shipping/COD fee).

| Rule | Detail |
|------|--------|
| Mode | `tax.mode='gst'` → this section; `'simple'` → single `tax.simple.rate`; `'none'` → zero tax |
| Unregistered | `gst.gstin` empty → zero GST, documents titled "Bill of Supply"; `pnpm run doctor` warns |
| Class resolution | `product.tax_class` → `productTypes[product.product_type].taxClass` → `gst.defaultClass` |
| HSN | `product.hsn_code` ?? class `hsn` |
| Slab selection | Per **unit** after discount. Iterate slabs ascending: taxable = inclusive ? `round(net × 100 / (100 + rate))` : `net`; choose first slab where `taxable ≤ upToUnitValue` (last slab has no limit) |
| Inclusive | `taxable = round(gross × 10000 / (10000 + rateBps))`, `tax = gross − taxable` |
| Exclusive | `tax = round(taxable × rateBps / 10000)` |
| Intra vs inter | `placeOfSupply === gst.stateCode` → `cgst = floor(tax/2)`, `sgst = tax − cgst`; else `igst = tax` |
| Shipping / COD fee | `shippingTax.mode='highest_item_rate'` → highest line rate in cart; `'fixed'` → given rate. Same inclusive/exclusive rule |
| Rounding | Half-up per line in paise; order totals = sums of line values (no re-rounding) |
| Snapshot | Every order item stores `hsn_code`, `tax_rate_bps`, `taxable_value`, `cgst/sgst/igst` — invoices never recompute |

> Example rates in `site.config.ts` follow the Sept-2025 GST rationalisation (apparel & footwear: 5% up to ₹2,500 per unit, 18% above). **Verify with a CA before launch**; changing them is config-only and affects new orders only.

### §18.4 Invoices & credit notes
- **Tax invoice** issued when an order first becomes `confirmed`: number `${invoicePrefix}/${fy}/${seq6}` (e.g. `SN/26-27/000123`, ≤ 16 chars), from `document_sequences` with an `INSERT … ON CONFLICT DO UPDATE` inside the TX (the counter row stays locked: gap-free, unique per FY).
- **Credit note** on every refund of an invoiced order (cancel after payment, return, partial refund): `${invoicePrefix}C/${fy}/${seq6}`; `reverseTax` reverses the stored taxable value and taxes pro-rata (by item for returns). Each refund works from what earlier credit notes left (`remainingLines`), so no line is credited twice and the last refund takes the remainder exactly.
- Document content: seller legal name, address, GSTIN, buyer name/address/GSTIN (if B2B), place of supply (state name + code), invoice no/date (IST), per item: description, HSN, qty, unit price, discount, taxable value, rate, CGST/SGST or IGST, total; shipping/COD fee lines; totals; amount in words; "Bill of Supply" variant if unregistered; signature line (`legal.businessName`).
- Rendered by shared `InvoiceDocument` / `CreditNoteDocument` (§19); printable HTML (browser "Save as PDF"). Server PDF generation is out of scope v1.
- Out of scope: e-invoicing (IRN/QR), e-way bills (Shiprocket can generate them for >₹50,000 consignments).

### §18.5 GST reports (P11)
`/admin/reports/gst?fy=26-27&month=4` (admin; month = calendar month, last month by default): summary (invoices, less credit notes, net), B2C by place of supply × rate, B2B invoices (customer GSTIN), HSN summary (UQC `NOS`, qty, taxable, taxes; shipping/COD fees have no HSN), credit notes (per note × rate, B2B/B2C), documents (number ranges, issued, cancelled) — CSV export each, for the store's CA to file GSTR-1/3B. Source: stored invoice snapshots and credit note lines only. Invoices are dated by `invoiced_at` (IST); an invoice of a cancelled order with no credit note (never paid) counts as a cancelled document.

---

## §19 Shared Code Catalog

> **Read before writing any helper, component, hook or schema.** If it exists here, import it. If you need something new that 2+ modules will use, create it in the shared location, give the file a one-line header comment (`/** Purpose. Usage: … */`) and a one-line TSDoc on each export, and **add a row here in the same change**. Module-only code stays in the module until a second module needs it (rule of two) — then move it here.

**Pure helpers — `src/lib/`** (safe on client and server unless marked 🔒 server-only)

| Path | Exports | Use for | Phase |
|------|---------|---------|-------|
| `lib/utils.ts` | `cn`, `slugify`, `humanize`, `selectOptions`, `absoluteUrl`, `withoutKeys` | classNames, slugs, labels from keys, select options, absolute links, copies without fields | 00, 03, 06, 12 |
| `lib/price-summary.ts` | `priceSummary` | Price breakdown rows + "Includes ₹X GST" (checkout, order page, emails) | 06 |
| `lib/address.ts` | `addressLines` | Printable address lines | 06 |
| `lib/safely.ts` | `safely` | Wrap client server-action calls: network failures become `{ok:false}`; redirects pass | 05, 06 |
| `lib/money.ts` | `formatMoney`, `toMinor`, `fromMinor`, `percentOff`, `allocate` | All money display/convert; MRP % off; exact pro-rata shares | 00, 07 |
| `lib/datetime.ts` | `formatDate`, `formatDayMonth`, `formatDateTime`, `formatRelative`, `formatLocalDateTime`, `formatYear`, `startOfDayInTz`, `financialYear`, `addDaysInTz`, `parseDay`, `toDay`, `formatMonth` | All date display & IST day math (`parseDay`/`toDay` ↔ date inputs) | 00, 04, 08, 10, 11, 12 |
| `lib/schedule.ts` | `dayFieldSchema`, `checkDayOrder`, `toSchedule`, `toDays`, `isLive`, `describeSchedule`, `scheduleStatus` | "From day … to day" windows (coupons, banners) | 10 |
| `lib/date-range.ts` | `parseDateRange`, `previousRange`, `bucketOf`, `bucketStart`, `bucketKeys`, `RANGE_PRESETS` | IST report ranges from the URL | 11 |
| `lib/csv.ts` | `toCsv`, `csvResponse` | CSV downloads, safe against spreadsheet formulas | 10, 11 |
| `lib/analytics.ts` | `track` | Client e-commerce events (no-op without a script) | 11 |
| `lib/color.ts` | `buildThemeCss`, `luminance`, `readableTextColor` | Theme CSS vars, contrast | 00 |
| `lib/india/states.ts` | `INDIAN_STATES`, `getStateByGstCode` | State selects, place of supply | 00 |
| `lib/india/validators.ts` | `pincodeSchema`, `indianMobileSchema`, `gstinSchema`, `normalizeMobile` | Address/phone/GSTIN validation | 00 |
| `lib/india/words.ts` | `amountInWordsINR` | Invoices | 00 |
| `lib/validation.ts` | `emailSchema`, `uuidSchema`, `slugSchema`, `trimmedText`, `honeypotSchema`, `moneyInputSchema` (₹ string → paise), `paginationSchema`, `phoneSchema`, `optionalPhoneSchema`, `optionalGstinSchema`, `addressSchema`, `MAX_IMAGE_BYTES` | Shared Zod schemas and upload limit — never redefine | 00, 02, 03, 10, 12 |
| `lib/logger.ts` | `logger`, `requestId` | Logging (redacted; UTC + IST times in production) | 00, 12 |
| `lib/redact.ts` | `redact`, `redactError` | Strip values from error text before logging | 12 |
| `lib/client-ip.ts` | `clientIp` | The caller's IP for limits and audit | 12 |
| `config/security-headers.ts` | `securityHeaders` | CSP and other response headers | 12 |
| `config/features.ts` | `isEnabled`, `requireFeature`, `FeatureGate` | Feature flags | 00 |
| `core/errors.ts` | `AppError`, `NotFoundError`, `ForbiddenError`, `UnauthorizedError`, `ValidationError`, `ConflictError`, `OutOfStockError` | Errors thrown by services | 00 |
| `core/types.ts` | `ActionResult`, `Paginated`, `Role`, `NavItem`, `ProductCardData`, `DeliveryEstimate`, `OrderAddress` | Shared domain types | 00, 04 |
| `lib/action.ts` 🔒 | `defineAction` | Every mutation | 02 |
| `lib/auth-client.ts` | `authClient` | Client-side auth calls | 02 |
| `modules/auth/session.ts` 🔒 | `getSession`, `requireUser`, `requireRole`, `requireStaff` | Protecting pages | 02, 03 |
| `modules/auth/roles.ts`, `next-path.ts` | `hasRole`, `STAFF_ROLES`, `safeNextPath`, `signInPath` | Role checks, safe redirects | 02, 12 |
| `modules/orders/access.ts` 🔒 | `canViewOrder`, `requireViewableOrder` | Buyer/guest access to an order (IDOR guard) | 07, 12 |
| `lib/list-params.ts` | `parseListParams`, `firstParam`, `oneOf`, `dayParam` | URL list state (search/sort/page), safe query values | 03, 11 |
| `lib/db-helpers.ts` 🔒 | `paginate`, `contains`, `uniqueViolation`, `orNotFound`, `nextDocumentNumber`, `decrementIfAvailable` | Pagination, safe `ilike`, duplicate-key errors, 404 on lookups; FY document numbers, conditional stock updates | 03, 06 |
| `lib/cache-tags.ts` | `tags.*` | Cache tags | 03 |
| `lib/storage-keys.ts` | `productImageKey`, `categoryImageKey`, `bannerImageKey`, `sizeChartImageKey`, `returnImageKey` | Storage keys | 01 |
| `lib/images.ts` 🔒 | `processImageUpload` | Validate + WebP convert uploads | 01 |
| `lib/uploads.ts` 🔒 | `storePublicImage` | Process + store an uploaded public image, returns key and URL | 10 |
| `db/columns.ts` | `id`, `createdAt`, `timestamps`, `money` | Table columns | 01 |
| `adapters/storage` 🔒 | `getStorage`, `getLocalStorage` | File storage | 01 |
| `adapters/email` 🔒 | `getEmail` | Sending email | 01 |
| `adapters/shipping` 🔒 | `getShipping`, `getFlatShipping` | Serviceability, rates, courier booking | 04, 07, 08 |
| `modules/shipping/service.ts` 🔒 | `getAvailableShippingMethods`, `checkDelivery`, `parcelFor` | Delivery options and parcel weight | 06, 08 |
| `modules/shipping/shipments.ts` 🔒 | `createShipmentForOrder`, `bookShipment`, `listShipments` | Shipping an order | 07, 08 |
| `modules/shipping/status.ts` | `SHIPMENT_LABELS`, `SHIPMENT_TONES`, `nextStatus` | Courier statuses in UI and tracking | 08 |
| `lib/cron.ts` 🔒 | `isCronRequest` | Guard `/api/cron/*` | 08 |
| `lib/background.ts` 🔒 | `runAfterResponse` | Slow follow-ups after the response (courier calls, bulk emails) | 09 |
| `modules/catalog/restock.ts` 🔒 | `announceRestock` | Call after any stock increase (back-in-stock emails) | 09 |
| `modules/catalog/storefront.ts` 🔒 | `getProductCardsByIds` (+ listing reads) | Product cards for chosen ids | 09 |
| `modules/orders/service.ts` 🔒 | `transition`, `getOrder`, `findOrderByNumber`, `nextOrderNumber` | Every order status change | 06, 07 |
| `modules/orders/events.ts` 🔒 | `addOrderEvent`, `GUEST_ACTOR` | Order timeline | 07 |
| `modules/orders/refunds.ts` 🔒 | `refundOrder`, `creditedLines` | Refunds + credit notes | 07 |
| `adapters/payment` 🔒 | `getPayment`, `getEnabledPayments` | Creating, verifying and refunding payments | 06 |
| `lib/rate-limit.ts` 🔒 | `rateLimit`, `limitRequest`, `RATE_LIMITS`, `tooManyMessage`, `tooManyRequests` | Throttling: `defineAction({ rateLimit: 'contact' })` or `limitRequest` in routes | 12 |

**Domain engines (pure)**

| Path | Exports | Use for | Phase |
|------|---------|---------|-------|
| `modules/tax/engine.ts` | `isGstCharged`, `resolveTaxClass`, `calculateLineTax`, `splitGst`, `calculateChargeTax`, `reverseTax` | All tax math (§18.3), credit-note reversal | 06, 07 |
| `modules/checkout/pricing.ts` | `calculateTotals`, `shippingCharge` | Cart/checkout/order totals | 06 |
| `modules/orders/state.ts` | `canTransition`, `nextActions` | Order status UI + guards | 06 |
| `modules/orders/invoice.ts`, `labels.ts` | `invoiceLines`, `remainingLines`, `itemComponents`; `ORDER_TONES`, `PAYMENT_TONES`, `statusLabel`, `paymentMethodLabel` | Invoice and credit lines; status badges | 07 |
| `modules/returns/state.ts`, `window.ts` | `canTransition`, `nextActions`; `returnDeadline` | Return status and window | 07 |
| `modules/catalog/variants.ts` | `generateVariants`, `resolveVariant`, `availableSizesForColor`, `isAvailable`, `variantTitle`, `buildSku` | Admin matrix, PDP picker, cart | 03, 04 |
| `modules/catalog/category-tree.ts` | `flattenTree`, `descendantIds`, `createsCycle` | Category menus and trees | 03 |
| `modules/cart/view.ts`, `limits.ts` | `summarize`, `applyChange`, `maxQuantity`, `CartView` | Cart totals and quantity caps | 05 |

**Hooks — `src/hooks/`**

| Path | Use for | Phase |
|------|---------|-------|
| `useActionForm.ts` | RHF + Zod + defineAction result → field errors + toast: `useActionForm({ schema, defaultValues, action })` | 02 |
| `useAutoSlug.ts` | Fill a slug from a name on new records | 03 |
| `useDebounce.ts` | Value after it stops changing (search suggestions) | 04 |
| `useUrlState.ts` | Update searchParams optimistically (filters, sort); resets `page` | 04 |

**Components — `src/components/shared/`**

| Path | Components | Phase |
|------|-----------|-------|
| `forms/` | `FormField`, `FormInput`, `FormNumberInput`, `FormTextarea`, `FormSelect` (`emptyLabel`, `onValueChange`), `FormCheckbox`, `MoneyInput` (₹ ↔ paise), `AmountInput` (bare paise input for grids), `PhoneInput` (+91), `PincodeInput`, `StateSelect`, `GstinInput`, `AddressForm` (account + checkout + admin), `SubmitButton`, `MarkdownField` (write + preview), `Honeypot` | 02, 03, 10 |
| `ConfirmDialog.tsx` | `ConfirmDialog` (destructive actions, any area) | 02 |
| `ActionButton.tsx`, `ActionDialog.tsx`, `DialogFields.tsx` | `ActionButton` (one-click action), `ActionDialog` (small form → action), `DialogInput`, `DialogSelect`, `DialogTextarea` | 07, 08 |
| `Markdown.tsx` | `Markdown` (sanitized markdown: descriptions, CMS) | 03 |
| `admin/` | `PageHeader`, `DataTable` (`toolbar` for extra inputs), `FilterSelect` (URL filter dropdown), `useSelection`, `FormSection`, `StatusBadge`, `ImageUploader`, `KpiCard` (`change`, `hint`), `AdminSkeleton`, `DateRangeFields`, `DateRangePicker` (preset + custom range) | 03, 07, 11 |
| `../layout/SideNav.tsx` | `SideNav` (icon sidebar: admin and account) | 03 |
| `Pagination.tsx` | `Pagination` (admin tables and storefront listings) | 04 |
| `CountBadge.tsx` | `CountBadge` (count on header icons) | 09 |
| `storefront/` | `ProductCard`, `ProductGrid` (`footer` slot), `Price`, `ColorSwatches`, `SizeSelector` (`selectSoldOut`), `QuantityStepper`, `SizeGuideDialog`, `PincodeChecker`, `FilterSidebar`, `SortSelect`, `Breadcrumbs`, `EmptyState`, `skeletons`, `JsonLd`, `Rating` | 04, 05, 09 |
| `documents/` | `InvoiceDocument`, `CreditNoteDocument`, `PackingSlip`, `DocumentSheet`, `TaxLinesTable`, `PrintButton` (A4; hide page chrome with `print:hidden`) | 07 |

**Email building blocks — `src/emails/components/`:** `EmailLayout`, `EmailButton` (P01), `OrderItemsTable`, `AddressBlock` (P06).

**Test helpers — `tests/helpers/`:** `makeConfig(overrides)` / `withConfig(overrides, load)` in `config.ts` (P00), `localEnv` (`.env` values for contract tests, P01), `withTestDb` / `testDatabaseUrl` in `db.ts` (integration tests, P02), `createTestStore` in `store.ts` (products, carts, placed orders, cleanup; P07); port suites in `tests/contracts/` (email, storage P01; shipping P04, P07; payment P06).
