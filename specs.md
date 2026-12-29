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
| 6 | Provider adapters (ports) | Storage, payments, email, cloud migration |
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

---

## §1 Product Overview

**ShopNest** is a modular, white-label, full-stack e-commerce web app. One config file rebrands the whole store.

**Actors**
- **Guest** — browse, search, cart, guest checkout (if enabled), order lookup.
- **Customer** — everything a guest can + account, addresses, order history, wishlist, reviews.
- **Staff** — admin panel: catalog, inventory, orders, content. No user/role management.
- **Admin** — everything, including customers/roles, coupons, settings view, audit log.

**Core (always on):** catalog, search, cart, checkout, payments, orders, auth/accounts, admin panel.
**Optional (feature flags):** wishlist, reviews, coupons, newsletter, banners, CMS pages, recently viewed, analytics, guest checkout.

**Non-goals (v1):** multi-vendor marketplace, multi-language i18n, multi-currency pricing, subscriptions, POS. Architecture must not block adding them later.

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
| Payments | `PaymentProvider` port → Stripe + Cash on Delivery (Razorpay later) | Swappable |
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
              └─> adapters/<kind>        ← via factory: getStorage(), getPayment(id), getEmail()
                    └─> core/ports       ← interfaces only (no vendor imports)
config/ is importable from everywhere. core/ imports nothing from app/modules/adapters.
```

**Hard rules**
1. Vendor SDKs (`@supabase/*`, `stripe`, `resend`, `@google-cloud/*`, `@aws-sdk/*`, `razorpay`) may be imported **only** inside `src/adapters/**`. Enforced by ESLint `no-restricted-imports`.
2. Pages/components never query the DB directly — they call `service.ts` (reads) or `actions.ts` (mutations).
3. A module imports another module only through that module's `service.ts` or `components/` — never its internals.
4. Core modules may call optional modules **only** behind `isEnabled('<feature>')`.
5. Store name, logo, colors, currency, locale, contact details are **never** hardcoded — read from `config`.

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
├── vercel.json               # cron jobs
├── docs/phases/              # phase plans + status index
├── .github/skills/           # AI skills (how-to workflows)
├── .github/workflows/ci.yml
├── public/brand/             # logo.svg, logo-dark.svg, favicon.ico, og-image.png
├── drizzle/                  # generated SQL migrations (never edit applied ones)
├── scripts/                  # setup.ts, doctor.ts, seed.ts, create-admin.ts, migrate-storage.ts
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
    │   ├── env.ts            # validated env (server-only), provider-conditional
    │   ├── features.ts       # isEnabled(), requireFeature(), <FeatureGate>
    │   └── fonts.ts          # supported next/font map
    ├── core/
    │   ├── ports/            # storage.ts, payment.ts, email.ts (interfaces only)
    │   ├── errors.ts         # AppError, NotFoundError, ForbiddenError, ValidationError
    │   └── types.ts          # ActionResult, Money, Paginated<T>, shared domain types
    ├── adapters/
    │   ├── storage/          # index.ts (factory), supabase.ts, local.ts, [gcs.ts, s3.ts]
    │   ├── payment/          # index.ts (factory), stripe.ts, cod.ts, [razorpay.ts]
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
    ├── components/
    │   ├── ui/               # shadcn primitives
    │   ├── layout/           # Header, Footer, Logo, MobileNav, AdminSidebar
    │   └── shared/           # ProductCard, Price, DataTable, ImageUploader, EmptyState...
    ├── emails/               # React Email templates (branding from config)
    ├── lib/
    │   ├── auth.ts           # Better Auth server instance
    │   ├── auth-client.ts    # Better Auth client
    │   ├── action.ts         # defineAction() wrapper (§9)
    │   ├── money.ts          # formatMoney, toMinor, fromMinor
    │   ├── cache-tags.ts     # all cache tag builders (§14)
    │   ├── logger.ts
    │   └── utils.ts          # cn(), slugify(), etc.
    └── middleware.ts         # (named proxy.ts on Next 16+) optimistic auth redirects only
```

**Module list**

| Module | Type | Feature flag | Owner phase |
|--------|------|--------------|-------------|
| `catalog` | core | — | 03, 04 |
| `auth` (session helpers, account) | core | — | 02 |
| `customers` (addresses, admin customers) | core | — | 02, 07 |
| `cart` | core | — | 05 |
| `checkout` (pricing engine, place order) | core | — | 06 |
| `orders` | core | — | 06, 07 |
| `admin` (dashboard, reports, audit) | core | — | 03, 10 |
| `notifications` (email senders) | core | — | 02, 06, 07 |
| `wishlist` | optional | `wishlist` | 08 |
| `reviews` | optional | `reviews` | 08 |
| `recently-viewed` | optional | `recentlyViewed` | 08 |
| `coupons` | optional | `coupons` | 09 |
| `newsletter` | optional | `newsletter` | 09 |
| `banners` | optional | `banners` | 09 |
| `cms` (pages + contact form) | optional | `cmsPages` | 09 |
| `analytics` | optional | `analytics` | 10 |

---

## §3 Site Config (`site.config.ts`)

One file controls branding and store behavior. It is validated by Zod at startup (`src/config/schema.ts`); invalid config fails the build with a readable error. Secrets **never** go here — only in env (§4).

```ts
// site.config.ts
import { defineConfig } from '@/config/schema';

export default defineConfig({
  site: {
    name: 'ShopNest',
    tagline: 'Everything you love, delivered.',
    description: 'ShopNest is a modern online store.',
    url: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
    logo: { light: '/brand/logo.svg', dark: '/brand/logo-dark.svg', alt: 'ShopNest', width: 140, height: 32 },
    favicon: '/brand/favicon.ico',
    ogImage: '/brand/og-image.png',
  },
  contact: {
    email: 'support@shopnest.example',
    phone: '+1 555 000 0000',
    address: '123 Market St, Springfield',
  },
  social: { instagram: '', facebook: '', x: '', youtube: '' },   // empty = hidden
  theme: {
    colors: { primary: '#4F46E5', primaryForeground: '#FFFFFF', accent: '#F59E0B' },
    radius: '0.5rem',
    font: 'inter',            // key from src/config/fonts.ts
    darkMode: true,
  },
  commerce: {
    currency: 'USD',          // ISO 4217
    locale: 'en-US',          // Intl formatting
    orderNumberPrefix: 'SN',  // → SN-000123
    tax: { rate: 0.08, inclusive: false, label: 'Sales tax' },
    shipping: {
      countries: ['US'],      // ISO-3166 alpha-2 allowed for shipping
      methods: [
        { id: 'standard', label: 'Standard (3–5 days)', amount: 499, freeOver: 5000 },
        { id: 'express',  label: 'Express (1–2 days)',  amount: 1499 },
      ],
    },
    inventory: { trackStock: true, allowBackorder: false, lowStockThreshold: 5 },
    pendingOrderTtlMinutes: 30,
    allowCustomerCancel: true, // customer may cancel while status = confirmed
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
    analytics: false,
  },
  featureOptions: {
    reviews: { requirePurchase: true, autoApprove: false },
    analytics: { provider: 'plausible', id: '' },   // 'plausible' | 'ga4'
  },
  providers: {
    storage: 'supabase',             // 'supabase' | 'local' | 'gcs' | 's3'
    email: 'resend',                 // 'resend' | 'console' | 'smtp'
    payments: ['stripe', 'cod'],     // order = display order at checkout
  },
  auth: { methods: ['email'], requireEmailVerification: true },   // add 'google' to enable OAuth
  navigation: {
    header: [{ label: 'Shop', href: '/products' }, { label: 'New', href: '/products?sort=newest' }],
    footer: [
      { title: 'Shop', links: [{ label: 'All products', href: '/products' }] },
      { title: 'Help', links: [{ label: 'Order lookup', href: '/orders/lookup' }] },
    ],
  },
  seo: { titleTemplate: '%s | ShopNest', defaultTitle: 'ShopNest', keywords: [] },
  notifications: { adminEmails: ['orders@shopnest.example'] },
});
```

**Rules**
- All money values in config are **integers in minor units** (499 = 4.99).
- `src/config/index.ts` exports `config` (typed, frozen). Import it as `import { config } from '@/config'`.
- Client components may import `config` (it contains no secrets).
- Theme colors are injected as CSS variables in the root layout (`--primary`, `--primary-foreground`, `--accent`, `--radius`) and consumed by Tailwind/shadcn tokens.
- Adding a config key: update Zod schema (with default) → `site.config.ts` → usage → this section. See skill `site-config`.

---

## §4 Environment Variables

Validated in `src/config/env.ts` (Zod, `server-only`). Variables for a provider are **required only when that provider is selected** in `config.providers`. `SKIP_ENV_VALIDATION=1` allowed for CI lint/typecheck only.

| Var | Required when | Purpose |
|-----|---------------|---------|
| `NEXT_PUBLIC_SITE_URL` | always | Absolute URL (emails, OAuth, webhooks, SEO) |
| `DATABASE_URL` | always | Runtime Postgres URL. Supabase: **transaction pooler** (port 6543) → client uses `prepare: false` |
| `DIRECT_DATABASE_URL` | migrations | Direct/session URL (port 5432) for drizzle-kit |
| `BETTER_AUTH_SECRET` | always | 32+ random chars |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | `auth.methods` has `google` | OAuth |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | storage=`supabase` | Server-side storage access (service role / secret key — never exposed to browser) |
| `STORAGE_PUBLIC_BUCKET` | storage≠local | Public assets bucket (default `public-assets`) |
| `STORAGE_PRIVATE_BUCKET` | storage≠local | Private files (default `private-assets`) |
| `LOCAL_STORAGE_DIR` | storage=`local` | Dev only, default `./.storage` |
| `RESEND_API_KEY`, `EMAIL_FROM` | email=`resend` | |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | email=`smtp` | |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | payments has `stripe` | |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | payments has `razorpay` | |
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
- Disabling a feature must never break a build or a page — verify by toggling each flag off in tests (`tests/features.test.ts` renders key pages with all flags off).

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
  ensureBuckets(): Promise<void>;                                      // used by setup script
  /** Hostname pattern for next/image remotePatterns */
  readonly publicHost: string | null;
}
```

**Rules:** DB stores **keys only** (e.g. `products/<productId>/<uuid>.webp`), never full URLs. URLs are built at render time via `getStorage().getPublicUrl(key)`. Key builders live in `src/lib/storage-keys.ts`. This makes moving providers a pure file copy (`scripts/migrate-storage.ts`).

### §6.2 Payment port

```ts
// src/core/ports/payment.ts
export type PaymentProviderId = 'stripe' | 'cod' | 'razorpay';
export interface CreatePaymentInput {
  orderId: string; orderNumber: string; amount: number; currency: string;
  customerEmail: string; lineItems: { name: string; unitAmount: number; quantity: number }[];
  successUrl: string; cancelUrl: string;
}
export type CreatePaymentResult =
  | { kind: 'redirect'; url: string; providerRef: string }               // Stripe Checkout
  | { kind: 'client'; providerRef: string; clientPayload: unknown }      // Razorpay JS
  | { kind: 'offline'; providerRef: null };                              // COD
export type PaymentEvent =
  | { type: 'payment.succeeded'; eventId: string; providerRef: string; orderId: string; amount: number }
  | { type: 'payment.failed' | 'payment.expired'; eventId: string; providerRef: string; orderId: string }
  | { type: 'refund.succeeded'; eventId: string; providerRef: string; orderId: string; amount: number }
  | { type: 'ignored'; eventId: string };
export interface PaymentProvider {
  readonly id: PaymentProviderId;
  readonly label: string;                         // shown at checkout
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  parseWebhook(request: Request): Promise<PaymentEvent>; // MUST verify signature, throw on invalid
  refund(input: { providerRef: string; amount: number }): Promise<{ refundRef: string }>;
}
```

Factory: `getPayment(id)`, `getEnabledPayments()` (ordered per config).

### §6.3 Email port

```ts
// src/core/ports/email.ts
export interface SendEmailInput { to: string | string[]; subject: string; react: React.ReactElement; replyTo?: string }
export interface EmailProvider { readonly id: 'resend' | 'console' | 'smtp'; send(input: SendEmailInput): Promise<{ id: string }> }
```

Email sending goes through `src/modules/notifications/send.ts` helpers (e.g. `sendOrderConfirmation(order)`) which render React Email templates and never throw into the caller's transaction (errors logged).

### §6.4 Contract tests
`tests/contracts/<kind>.contract.ts` exports a reusable suite. Every adapter must pass it. Local/console/fake adapters run in CI always; vendor adapters run when their env vars are present.

---

## §7 Data Model

### §7.1 Conventions
- Tables/columns `snake_case`; Drizzle TS fields `camelCase`.
- PK `id uuid default gen_random_uuid()` — except Better Auth tables (`user`, `session`, `account`, `verification`) which use `text` ids; FKs to `user.id` are `text`.
- `created_at`, `updated_at` `timestamptz` on every mutable table (helper `timestamps` in `src/db/columns.ts`).
- **Money = integer minor units** (column type `integer`), currency stored on orders/payments.
- Every table calls `.enableRLS()` with **no policies** → Supabase's public REST API cannot read data; app accesses DB as owner via `DATABASE_URL`.
- Index every FK and every column used in filters/sorts.
- Never edit an applied migration; add a new one.

### §7.2 Tables (owner phase in brackets)

**Catalog [P01]**

| Table | Columns |
|-------|---------|
| `categories` | id, parent_id→categories (null), name, slug (unique), description, image_key, position int, is_active bool, seo_title, seo_description, timestamps |
| `products` | id, name, slug (unique), short_description, description (markdown), category_id→categories, brand, tags text[], status enum(`draft`,`active`,`archived`), is_featured bool, options jsonb `[{name:'Size',values:['S','M']}]`, rating_avg numeric(2,1) default 0, rating_count int default 0, seo_title, seo_description, search_vector tsvector (generated: name A, tags B, short_description/description C, GIN index), timestamps |
| `product_variants` | id, product_id→products (cascade), sku (unique), title (e.g. `M / Red`), option_values jsonb `{Size:'M',Color:'Red'}` (GIN), price int, compare_at_price int null, cost_price int null, stock int default 0, weight_grams int null, is_default bool, position int, timestamps |
| `product_images` | id, product_id→products (cascade), variant_id→product_variants null, storage_key, alt, position int, created_at |
| `inventory_movements` | id, variant_id→product_variants, delta int, reason enum(`initial`,`restock`,`sale`,`cancel`,`adjustment`,`return`), reference text null (order id), note, created_by text null, created_at |

> Every product has **≥1 variant**. Simple products have one `is_default` variant with `title='Default'`. Cart and orders always reference `variant_id`.

**Auth & customers [P02]**

| Table | Columns |
|-------|---------|
| `user` (Better Auth) | id text, name, email, email_verified, image, created_at, updated_at, **role** enum(`customer`,`staff`,`admin`) default customer, **phone**, banned, ban_reason, ban_expires (admin plugin) |
| `session`, `account`, `verification` | Better Auth managed (generate with Better Auth CLI, then commit as Drizzle schema) |
| `addresses` | id, user_id→user (cascade), label, full_name, phone, line1, line2, city, state, postal_code, country (ISO-2), is_default_shipping, is_default_billing, timestamps |

**Cart [P05]**

| Table | Columns |
|-------|---------|
| `carts` | id, user_id→user null (unique where not null), timestamps |
| `cart_items` | id, cart_id→carts (cascade), variant_id→product_variants (cascade), quantity int, created_at; unique(cart_id, variant_id) |

**Orders & payments [P06, P07]**

| Table | Columns |
|-------|---------|
| `orders` | id, order_number text unique (prefix + `order_number_seq`), user_id→user null, email, phone, status enum (§12), payment_status enum(`unpaid`,`pending`,`paid`,`failed`,`refunded`,`partially_refunded`), payment_provider text, currency, subtotal, discount_total, shipping_total, tax_total, total, coupon_code null, shipping_address jsonb, billing_address jsonb, shipping_method jsonb `{id,label,amount}`, customer_note, admin_note, expires_at null, placed_at, cancelled_at, timestamps |
| `order_items` | id, order_id→orders (cascade), product_id null (set null), variant_id null (set null), product_name, variant_title, sku, image_key, unit_price, quantity, line_total |
| `payments` | id, order_id→orders, provider, provider_ref, amount, currency, status enum(`pending`,`succeeded`,`failed`,`refunded`,`partially_refunded`), refunded_amount int default 0, raw jsonb, timestamps |
| `payment_events` | id text PK (provider event id), provider, type, received_at, processed_at — webhook idempotency |
| `order_events` [P07] | id, order_id→orders, type enum(`status_changed`,`payment`,`shipment`,`refund`,`note`,`email`), from_status, to_status, message, actor_id text null, metadata jsonb, created_at |
| `shipments` [P07] | id, order_id→orders, carrier, tracking_number, tracking_url, shipped_at, delivered_at, timestamps |

**Engagement [P08]**

| Table | Columns |
|-------|---------|
| `wishlist_items` | id, user_id→user (cascade), product_id→products (cascade), created_at; unique(user_id, product_id) |
| `reviews` | id, product_id→products (cascade), user_id→user, order_id null, rating smallint (1–5, check), title, body, status enum(`pending`,`approved`,`rejected`), is_verified_purchase bool, timestamps; unique(product_id, user_id) |

**Marketing & content [P09]**

| Table | Columns |
|-------|---------|
| `coupons` | id, code (unique, uppercase), description, type enum(`percent`,`fixed`,`free_shipping`), value int, min_subtotal int null, max_discount int null, usage_limit int null, usage_limit_per_customer int null, used_count int default 0, applies_to enum(`all`,`categories`), category_ids uuid[], starts_at, ends_at, is_active, timestamps |
| `coupon_redemptions` | id, coupon_id→coupons, order_id→orders, user_id null, email, amount, created_at |
| `newsletter_subscribers` | id, email unique, status enum(`pending`,`subscribed`,`unsubscribed`), token, confirmed_at, created_at |
| `banners` | id, title, subtitle, image_key, cta_label, cta_href, position int, is_active, starts_at, ends_at, timestamps |
| `pages` | id, slug unique, title, body (markdown), is_published, show_in_footer, seo_title, seo_description, timestamps |

**Ops [P10, P11]**

| Table | Columns |
|-------|---------|
| `audit_logs` [P10] | id, actor_id text, action, entity_type, entity_id, changes jsonb, ip, created_at |
| `rate_limits` [P11] | key text PK, count int, window_start timestamptz |

---

## §8 Routes & Pages

Legend: 🔓 public · 👤 signed-in · 🛠 staff/admin · 👑 admin only · ⚑ feature flag

**Storefront `(shop)`**

| Route | Purpose | Phase |
|-------|---------|-------|
| `/` 🔓 | Home: banners⚑ or config hero, featured categories, featured, new arrivals, best sellers | 04 |
| `/products` 🔓 | All products: filters (category, price, in-stock, options), sort, pagination via searchParams | 04 |
| `/categories/[...slug]` 🔓 | Category listing (same filters) + subcategories | 04 |
| `/products/[slug]` 🔓 | PDP: gallery, variant picker, price, stock, add to cart, reviews⚑, related, recently viewed⚑ | 04 |
| `/search?q=` 🔓 | Full-text search results | 04 |
| `/cart` 🔓 | Cart page | 05 |
| `/checkout` 🔓/👤 | Checkout (guest only if `guestCheckout`) | 06 |
| `/checkout/success?order=` 🔓 | Confirmation (polls while payment pending) | 06 |
| `/orders/lookup` 🔓 | Guest order lookup (number + email) | 07 |
| `/wishlist` 👤⚑ | Wishlist | 08 |
| `/pages/[slug]` 🔓⚑ | CMS page | 09 |
| `/contact` 🔓⚑ | Contact form (cmsPages) | 09 |
| `/newsletter/confirm`, `/newsletter/unsubscribe` 🔓⚑ | Double opt-in / unsubscribe | 09 |

**Auth `(auth)`:** `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/verify-email` [02]

**Account `/account` 👤:** `/account` (profile), `/account/addresses`, `/account/orders`, `/account/orders/[number]`, `/account/security` [02, 07]; `/account/wishlist`⚑ redirects to `/wishlist` [08]

**Admin `/admin` 🛠**

| Route | Phase |
|-------|-------|
| `/admin` dashboard | 03 (shell), 10 (KPIs) |
| `/admin/products`, `/new`, `/[id]` | 03 |
| `/admin/categories`, `/new`, `/[id]` | 03 |
| `/admin/inventory` | 03 |
| `/admin/orders`, `/[id]`, `/[id]/invoice` | 07 |
| `/admin/customers` 👑, `/[id]` | 07 |
| `/admin/reviews` ⚑ | 08 |
| `/admin/coupons` 👑⚑, `/admin/banners`⚑, `/admin/pages`⚑, `/admin/newsletter`⚑ | 09 |
| `/admin/reports` | 10 |
| `/admin/audit-log` 👑, `/admin/settings` 👑 (read-only config + provider health) | 10 |

**API `/api`**

| Route | Purpose | Phase |
|-------|---------|-------|
| `/api/auth/[...all]` | Better Auth handler | 02 |
| `/api/health` | DB + storage + email provider check (no secrets in output) | 01 |
| `/api/search/suggest?q=` | Header search suggestions | 04 |
| `/api/webhooks/[provider]` | Payment webhooks → `getPayment(provider).parseWebhook()` | 06 |
| `/api/cron/expire-orders` | Cancel expired `pending_payment` orders, restock (Bearer `CRON_SECRET`) | 06 |
| `/api/cron/cleanup` | Delete stale guest carts (>30d), old rate-limit rows | 11 |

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

`defineAction` order: feature check → auth/role check → rate limit → Zod `safeParse` (→ `fieldErrors`) → handler → map `AppError` to `{ok:false}`; unknown errors are logged and return a generic message. Default `auth` is `'user'` (secure by default; public must be explicit).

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

- Better Auth with Drizzle adapter; plugins: `admin` (roles, ban), built-in rate limiting. Email+password; email verification required (configurable); password reset; optional Google OAuth via `config.auth.methods`.
- Helpers in `src/modules/auth/session.ts`: `getSession()`, `requireUser()` (redirects to `/sign-in?next=`), `requireRole(roles)` (403 page).
- `middleware.ts` / `proxy.ts` does **optimistic** cookie-presence redirects for `/account/*` and `/admin/*`. Real checks happen in layouts **and** in every action (`defineAction`).
- `next` redirect param must be a relative path (prevent open redirects).
- Role matrix:

| Capability | customer | staff | admin |
|------------|:--:|:--:|:--:|
| Storefront, own account/orders | ✓ | ✓ | ✓ |
| Admin: products, categories, inventory, orders, reviews, banners, pages | | ✓ | ✓ |
| Admin: customers, roles, coupons, newsletter export, audit log, settings | | | ✓ |
| Refunds | | | ✓ |

- First admin is created by `pnpm setup` / `pnpm create-admin` from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

---

## §11 Pricing, Checkout & Payments Flow

### §11.1 Pricing engine (pure, unit-tested)
`src/modules/checkout/pricing.ts`

```ts
calculateTotals({ lines, shippingMethodId, discount, config }) => {
  subtotal, discountTotal, shippingTotal, taxTotal, total
}
```
Order: subtotal → discount (coupons⚑, capped at subtotal) → shipping (method amount, 0 if `freeOver` reached on discounted subtotal, 0 if coupon `free_shipping`) → tax (`rate` on discounted subtotal + shipping; if `inclusive`, tax is extracted not added) → total. All integer math; round half-up per step. **Server always recomputes; client totals are display-only.**

### §11.2 Place order sequence

```mermaid
sequenceDiagram
  participant U as Customer
  participant A as placeOrder action
  participant DB as Postgres
  participant P as PaymentProvider
  U->>A: submit checkout form
  A->>DB: load cart + variants, validate stock/prices
  A->>A: calculateTotals()
  A->>DB: TX: insert order(pending_payment) + items, decrement stock (WHERE stock >= qty), coupon redemption
  A->>P: createPayment()
  alt redirect (Stripe)
    A-->>U: redirect to provider
    P->>DB: webhook /api/webhooks/stripe → payment.succeeded → order confirmed, payment_status paid
  else offline (COD)
    A->>DB: order confirmed, payment_status pending
  end
  A->>DB: clear cart
  A-->>U: /checkout/success?order=...
```

- Stock decrement uses a conditional `UPDATE ... SET stock = stock - $qty WHERE id = $id AND stock >= $qty` (skip check if `allowBackorder`); 0 rows → abort TX with `OutOfStockError`.
- `expires_at = now + pendingOrderTtlMinutes`. Cron cancels expired orders and restocks.
- Stripe cancel URL → cancel order, restock, restore items to cart.
- Webhooks: verify signature → insert `payment_events` (PK conflict ⇒ already processed, return 200) → apply event → 200.
- Order confirmation email is sent after commit (never inside the TX).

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

- Transition table lives in `src/modules/orders/state.ts` (`canTransition(from, to)`), unit-tested. All status changes go through `ordersService.transition()` which writes `order_events`, restocks on cancel, triggers refunds/emails.
- Partial refunds keep status, set `payment_status = partially_refunded`.
- COD: admin marks paid (`payment_status: pending → paid`), typically at delivery.

---

## §13 Design System & UI

- **Look:** clean, modern, image-first. Generous whitespace, 4/8px spacing scale, max content width 1280px.
- **Tokens:** CSS variables from `config.theme` (`--primary`, `--primary-foreground`, `--accent`, `--radius`) + shadcn neutral palette; dark mode via `next-themes` when `theme.darkMode`.
- **Fonts:** `src/config/fonts.ts` maps keys (`inter`, `poppins`, `manrope`, `dm-sans`) to `next/font/google` instances (next/font needs static calls).
- **Breakpoints:** mobile-first; product grid 2 cols (mobile) → 3 (md) → 4 (lg).
- **Storefront components:** `Header` (logo, nav, search, account, wishlist⚑, cart badge), `MobileNav` (Sheet), `Footer`, `ProductCard`, `ProductGrid`, `Price` (sale + compare-at), `VariantPicker`, `Gallery`, `QuantityStepper`, `CartDrawer`, `Rating`⚑, `Breadcrumbs`, `EmptyState`, `Pagination`, `FilterSidebar` (Sheet on mobile).
- **Admin components:** `AdminShell` (sidebar from registry, topbar), `PageHeader`, `DataTable` (server-driven search/sort/pagination via URL), `FormSection`, `ImageUploader` (drag-reorder), `ConfirmDialog`, `StatusBadge`, `KpiCard`, `Chart`.
- **States:** every data view has loading (skeleton), empty, and error states. Toasts (sonner) for action results.
- **Accessibility:** WCAG 2.1 AA, visible focus, labels on all inputs, alt text required on product images (admin enforces).

---

## §14 Caching & Performance

- Cache tags defined only in `src/lib/cache-tags.ts`: `catalog`, `product:<id>`, `category:<id>`, `banners`, `pages`, `page:<slug>`.
- Storefront reads are cached with tags (use the caching API of the installed Next.js version); every admin mutation revalidates the matching tags in the action.
- Cart, checkout, account, admin: dynamic, uncached.
- Images: `next/image` with `remotePatterns` from the active storage adapter's `publicHost`; uploads converted to WebP via `sharp`, max 2000px.
- Targets: Lighthouse ≥ 90 (performance, a11y, SEO) on home, PLP, PDP.

---

## §15 Security

- Zod validation on every action input and route handler input.
- Authorization in `defineAction` + layouts; never trust middleware alone.
- Secrets only in env, read only through `src/config/env.ts` (`server-only`).
- RLS enabled on all tables (no policies). `scripts/doctor.ts` fails if any table lacks RLS.
- Uploads: allow-list MIME (`image/jpeg|png|webp|avif`), max 5 MB, verify magic bytes with `sharp` metadata, re-encode, random UUID keys.
- Webhooks: signature verification in adapter, idempotency table.
- Cron routes: `Authorization: Bearer ${CRON_SECRET}`.
- Rate limits (P11): sign-in/up (Better Auth), contact form, newsletter, review submit, place order, search suggest.
- Security headers in `next.config.ts`: CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, frame-ancestors none.
- Markdown rendered with sanitization (`rehype-sanitize`); no `dangerouslySetInnerHTML` except JSON-LD.
- Order lookup / success page require order number **and** matching email or session ownership.

---

## §16 Testing & Quality Gates

| Layer | Tool | What |
|-------|------|------|
| Unit | Vitest | pricing, order state machine, money, slug, schemas, config validation |
| Integration | Vitest + test Postgres | services (catalog, cart, checkout, orders) |
| Contract | Vitest | every adapter vs its port suite (§6.4) |
| E2E | Playwright | browse → cart → guest COD checkout → admin ships → customer sees shipped; feature flags off smoke |

**Definition of done for any task:** `pnpm lint && pnpm typecheck && pnpm test` pass; `pnpm build` passes at phase end; docs updated per AGENTS.md §Doc protocol.

Test DB: local Postgres via `docker compose up db` or a separate Supabase project; `TEST_DATABASE_URL`.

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
| D10 | 2026-12-29 | Stripe Checkout (hosted) + COD first; Razorpay in P13 | Lowest PCI scope; region gateways via adapter |
