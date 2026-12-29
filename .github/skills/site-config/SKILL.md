---
name: site-config
description: "Rebrand or reconfigure ShopNest via site.config.ts. Use when: changing store name, logo, favicon, colors, font, currency, locale, timezone (IST), GST rates/HSN/slabs/seller GSTIN, product types, sizes, color swatches, shipping methods, Shiprocket options, enabling/disabling Razorpay or COD, contact/legal/grievance details, navigation, feature flags, or provider selection; adding a new config key; something is hardcoded that should come from config."
---

# Site Config (`site.config.ts`)

Single source of truth for branding and store behavior. Spec: `specs.md` §3. Secrets never go here (use env, `specs.md` §4).

## Rebrand (no code changes)
1. Replace files in `public/brand/` (`logo.svg`, `logo-dark.svg`, `favicon.ico`, `og-image.png`) or point `site.logo.*` to new paths.
2. Edit `site.config.ts`: `site.name`, `tagline`, `description`, `logo.width/height/showName`, `theme.colors`, `theme.font` (key from `src/config/fonts.ts`), `contact`, `social`. Page titles and logo alt follow `site.name` (override with `seo.titleTemplate` if needed).
3. `pnpm dev` → verify header, footer, page title, emails (console adapter writes to `.emails/`).

## Common changes
| Goal | Key |
|------|-----|
| Currency / number format / timezone | `localization.currency`, `.locale`, `.timezone` (money in config is paise) |
| GST rates / slabs / HSN | `tax.gst.classes.<class>.slabs` (`[{ upToUnitValue: 250000, rate: 5 }, { rate: 18 }]`), `.hsn` — affects new orders only |
| Seller GSTIN / state | `tax.gst.gstin`, `tax.gst.stateCode` (GST state code, e.g. `29`) |
| Prices include GST? | `tax.pricesIncludeTax` |
| Non-India store | `tax.mode: 'simple'` (+ `tax.simple.rate`) or `'none'` |
| Sizes / attributes / colors | `catalog.productTypes.<type>.sizes`, `.attributes`, `catalog.colorSwatches` |
| Shipping methods / free shipping | `shipping.methods[]` (`amount`, optional `freeOver`), `shipping.countries` |
| Enable Shiprocket | `providers.shipping: 'shiprocket'` + env + `shipping.shiprocket.*`; optional `shipping.rates: 'provider'` |
| Turn Razorpay / COD on or off | `payments.razorpay.enabled`, `payments.cod.enabled` (+ COD `fee`, `minOrderValue`, `maxOrderValue`) |
| Order / invoice prefix | `commerce.orderNumberPrefix`, `commerce.invoicePrefix` (max 2 chars — GST invoice numbers must stay ≤ 16) |
| Returns window | `featureOptions.returns.windowDays` |
| Legal / grievance officer | `legal.*` |
| Turn a feature on/off | `features.<flag>` |
| Switch storage/email | `providers.*` + set required env vars (`pnpm run doctor` tells you which) |
| Menus | `navigation.header`, `navigation.footer` |

## Add a new config key
1. `src/config/schema.ts`: add to the Zod schema **with a default** (so existing configs stay valid). Types derive automatically.
2. `site.config.ts`: add the value.
3. Use it via `import { config } from '@/config'`. Never read `site.config.ts` directly elsewhere.
4. Add/extend a test in `src/config/schema.test.ts`.
5. Update `specs.md` §3 example + rules.

## Add a font option
Add an entry in `src/config/fonts.ts` (static `next/font/google` call) and the key to the `theme.font` enum in the schema.

## Rules
- Never hardcode store name, colors, currency, locale, timezone, tax rates, or contact anywhere in `src/` — search for literals after changes.
- Config is public (bundled to client). Do not put secrets in it.
- Changing config requires a rebuild/redeploy in production. GST changes never alter existing orders (they store tax snapshots).
