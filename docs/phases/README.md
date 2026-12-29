# ShopNest — Implementation Phases

> **For AI agents:** implement phases **in order**. Each phase file is self-contained: goal, scope, tasks, files, acceptance criteria, tests, docs to update, and a kickoff prompt. Use skill `implement-phase`.
> Status values: `not-started` · `in-progress` · `done` · `blocked`.

## Status

| # | Phase | Status | Depends on | Spec sections |
|---|-------|--------|------------|---------------|
| 00 | [Foundation, config, India localization & shared toolkit](phase-00-foundation.md) | done | — | §2, §3, §5, §13, §18.1–2, §19 |
| 01 | [Database & provider adapters (storage, email)](phase-01-data-and-adapters.md) | done | 00 | §4, §6, §7 |
| 02 | [Authentication, accounts & shared form kit](phase-02-auth-accounts.md) | done | 01 | §9, §10, §18.2 |
| 03 | [Admin panel & fashion catalog management](phase-03-admin-catalog.md) | done | 02 | §3, §7, §13, §14 |
| 04 | [Storefront, search, SEO & pincode check](phase-04-storefront.md) | done | 03 | §6.4, §8, §13, §14 |
| 05 | [Cart](phase-05-cart.md) | done | 04 | §7, §9 |
| 06 | [Checkout, GST, Razorpay + COD, order creation](phase-06-checkout-payments.md) | done | 05 | §6.2, §11, §12, §18 |
| 07 | [Order management, GST invoices, returns & exchanges](phase-07-orders.md) | done | 06 | §12, §18.4 |
| 08 | [Shipping integration: Shiprocket (ships disabled)](phase-08-shipping-shiprocket.md) | done | 07 | §6.4 |
| 09 | [Optional features I: wishlist, reviews, recently viewed, back-in-stock](phase-09-engagement-features.md) | done | 07 | §5 |
| 10 | [Optional features II: coupons, newsletter, banners, CMS](phase-10-marketing-content.md) | done | 07 | §5, §11 |
| 11 | [Admin dashboard, reports, GST reports & audit](phase-11-dashboard-reports.md) | done | 07 | §8, §18.5 |
| 12 | [Hardening: security, performance, a11y, e2e, duplicate-code audit](phase-12-hardening.md) | done | 08–11 | §15, §16, §19 |
| 13 | [Setup automation, deployment & go-live](phase-13-deployment.md) | done (docs; Docker/migrate workflow not built) | 12 | §4, §18 |
| 14 | [Extra adapters & cloud portability (GCS, S3, Stripe, SMTP)](phase-14-cloud-portability.md) | not-started | 13 (any adapter can start after 06) | §6 |

```mermaid
graph LR
  P00 --> P01 --> P02 --> P03 --> P04 --> P05 --> P06 --> P07
  P07 --> P08 & P09 & P10 & P11
  P08 & P09 & P10 & P11 --> P12 --> P13 --> P14
  P06 -.optional early.-> P14
```

**MVP checkpoint:** after Phase 07 the store can sell in India end to end (fashion catalog, cart, GST-correct checkout with Razorpay/COD, invoices, manual shipping, returns). Phase 08 adds Shiprocket (kept disabled until you enable it). Phases 09–11 add optional features and reporting; 12–13 make it production-ready.

**Phase 14 is optional** and not planned: it is only needed to leave Supabase/Vercel or add Stripe or SMTP.

## Phase file template

Every phase file follows this structure so agents can scan it quickly:

```
# Phase NN — Title
| Status | Depends on | Skills | Spec sections |
## Goal                 one paragraph
## Scope                in / out
## Tasks                NN.1, NN.2 … each with concrete steps
## Files                create / modify list
## Acceptance criteria  checkbox list (tick when done)
## Tests                what must be tested
## Docs to update       exact sections
## Kickoff prompt       copy-paste prompt for the implementing model
## Implementation notes filled in by the implementer (deviations, gotchas)
```
