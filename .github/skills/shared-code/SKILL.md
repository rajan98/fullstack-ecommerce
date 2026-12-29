---
name: shared-code
description: "Find, reuse, or add shared (reusable) code in ShopNest. Use when: writing any helper, utility, hook, Zod schema, form field, UI component, email block or printable document; formatting money/dates; validating PIN, mobile, GSTIN; noticing duplicated code across modules; moving module code to a shared location; updating the Shared Code Catalog (specs §19)."
---

# Shared Code (reuse first)

Catalog: `specs.md` §19 — the single index of reusable code. Rule in AGENTS.md §5 #11.

## Before writing anything
1. Open `specs.md` §19 and scan the table for your need (money, dates, India validators, address form, price block, data table, documents…).
2. If not listed, search the code: `grep` for the concept in `src/lib`, `src/hooks`, `src/components/shared`, `src/emails/components`, `src/modules/*/` (e.g. `formatMoney`, `AddressForm`, `pincode`).
3. Found → import it. Need a small extension → extend the shared item (keep backward compatible) instead of copying it.

## Where shared code lives
| Kind | Location | Notes |
|------|----------|-------|
| Pure helpers (client + server safe) | `src/lib/*.ts`, `src/lib/india/*` | No React, no DB |
| Server-only helpers | `src/lib/*.ts` with `import 'server-only'` | Mark 🔒 in §19 |
| Shared Zod schemas | `src/lib/validation.ts` (+ `lib/india/validators.ts`) | Forms and actions import the same schema |
| Domain engines (pure) | `src/modules/<m>/<engine>.ts` (e.g. `tax/engine.ts`, `checkout/pricing.ts`) | Used by many modules; list in §19 |
| Client hooks | `src/hooks/` | |
| UI components | `src/components/shared/{storefront,admin,forms,documents}/` | Presentational; data via props |
| Email blocks | `src/emails/components/` | |
| Test helpers | `tests/helpers/` | factories, `withConfig`, db reset |

## Rule of two
- Code used by **one** module stays in that module.
- The moment a **second** module needs it: move it to the shared location, update both imports, add the §19 row — in the same change. Never copy-paste.

## Writing a shared item
1. File header (one line): `/** Format paise as INR using config locale. Usage: formatMoney(129950) → "₹1,299.50" */`
2. One-line TSDoc on each export. No multi-paragraph docs.
3. Read settings from `config` (never hardcode currency/timezone/rates).
4. Pure where possible; side effects only in 🔒 server helpers.
5. Unit test next to it (`*.test.ts`).
6. Add/update the row in `specs.md` §19: path · exports · use for · phase.

## Never duplicate these (always import)
`formatMoney`, `percentOff` · `formatDate`/`formatDateTime`/`financialYear` · `pincodeSchema`, `indianMobileSchema`, `gstinSchema` · `addressSchema`, `AddressForm`, `StateSelect`, `PhoneInput`, `MoneyInput` · `defineAction` · `parseListParams`, `paginate`, `DataTable` · `calculateTotals`, `calculateLineTax` · `Price`, `ProductCard` · `InvoiceDocument` · `nextDocumentNumber`, `decrementIfAvailable`.

## Checklist
- [ ] Searched §19 + code before writing
- [ ] New reusable code placed in shared location with header comment
- [ ] §19 row added/updated
- [ ] No `toLocaleString`/`Intl.*` outside `lib/money.ts` and `lib/datetime.ts`
