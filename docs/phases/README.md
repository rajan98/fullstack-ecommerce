# ShopNest — Implementation Phases

> **For AI agents:** implement phases **in order**. Each phase file is self-contained: goal, scope, tasks, files, acceptance criteria, tests, docs to update, and a kickoff prompt. Use skill `implement-phase`.
> Status values: `not-started` · `in-progress` · `done` · `blocked`.

## Status

| # | Phase | Status | Depends on | Spec sections |
|---|-------|--------|------------|---------------|
| 00 | [Foundation, config & design system](phase-00-foundation.md) | not-started | — | §2, §3, §5, §13 |
| 01 | [Database & provider adapters](phase-01-data-and-adapters.md) | not-started | 00 | §4, §6, §7 |
| 02 | [Authentication & accounts](phase-02-auth-accounts.md) | not-started | 01 | §9, §10 |
| 03 | [Admin panel & catalog management](phase-03-admin-catalog.md) | not-started | 02 | §7, §13, §14 |
| 04 | [Storefront catalog, search & SEO](phase-04-storefront.md) | not-started | 03 | §8, §13, §14 |
| 05 | [Cart](phase-05-cart.md) | not-started | 04 | §7, §9 |
| 06 | [Checkout, payments & order creation](phase-06-checkout-payments.md) | not-started | 05 | §6.2, §11, §12 |
| 07 | [Order management & customer orders](phase-07-orders.md) | not-started | 06 | §12 |
| 08 | [Optional features I: wishlist, reviews, recently viewed](phase-08-engagement-features.md) | not-started | 07 | §5 |
| 09 | [Optional features II: coupons, newsletter, banners, CMS](phase-09-marketing-content.md) | not-started | 07 | §5, §11 |
| 10 | [Admin dashboard, reports & audit](phase-10-dashboard-reports.md) | not-started | 07 | §8 |
| 11 | [Hardening: security, performance, a11y, e2e](phase-11-hardening.md) | not-started | 08, 09, 10 | §15, §16 |
| 12 | [Setup automation, deployment & go-live](phase-12-deployment.md) | not-started | 11 | §4 |
| 13 | [Extra adapters & cloud portability (GCS, S3, Razorpay, SMTP)](phase-13-cloud-portability.md) | not-started | 12 (can start after 06) | §6 |

```mermaid
graph LR
  P00 --> P01 --> P02 --> P03 --> P04 --> P05 --> P06 --> P07
  P07 --> P08 & P09 & P10
  P08 & P09 & P10 --> P11 --> P12 --> P13
  P06 -.optional early.-> P13
```

**MVP checkpoint:** after Phase 07 the store can sell (catalog, cart, checkout, orders, admin). Phases 08–10 add optional features; 11–12 make it production-ready.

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
