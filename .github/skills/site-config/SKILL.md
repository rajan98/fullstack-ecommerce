---
name: site-config
description: "Rebrand or reconfigure ShopNest via site.config.ts. Use when: changing store name, logo, favicon, colors, font, currency, locale, tax, shipping, contact, navigation, feature flags, or provider selection; adding a new config key; something is hardcoded that should come from config."
---

# Site Config (`site.config.ts`)

Single source of truth for branding and store behavior. Spec: `specs.md` §3. Secrets never go here (use env, `specs.md` §4).

## Rebrand (no code changes)
1. Replace files in `public/brand/` (`logo.svg`, `logo-dark.svg`, `favicon.ico`, `og-image.png`) or point `site.logo.*` to new paths.
2. Edit `site.config.ts`: `site.name`, `tagline`, `description`, `logo.width/height`, `theme.colors`, `theme.font` (key from `src/config/fonts.ts`), `contact`, `social`, `seo.titleTemplate`.
3. `pnpm dev` → verify header, footer, page title, emails (console adapter writes to `.emails/`).

## Common changes
| Goal | Key |
|------|-----|
| Currency / number format | `commerce.currency`, `commerce.locale` (money in config is minor units) |
| Tax | `commerce.tax.rate` (0.08 = 8%), `inclusive` |
| Shipping | `commerce.shipping.methods[]` (`amount`, optional `freeOver`), `countries` |
| Order number prefix | `commerce.orderNumberPrefix` |
| Turn a feature on/off | `features.<flag>` |
| Switch storage/email/payments | `providers.*` + set required env vars (`pnpm doctor` tells you which) |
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
- Never hardcode store name, colors, currency, locale, or contact anywhere in `src/` — search for literals after changes.
- Config is public (bundled to client). Do not put secrets in it.
- Changing config requires a rebuild/redeploy in production.
