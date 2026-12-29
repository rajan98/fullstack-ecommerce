/** Zod schema for site.config.ts (specs §3). Usage: export default defineConfig({ ... }) */
import { z } from 'zod';
// Relative imports: next.config.ts loads this file and can't resolve "@/" aliases here.
import { getStateByGstCode } from '../lib/india/states';
import { gstinSchema, pincodeSchema } from '../lib/india/validators';

export const FONT_KEYS = ['inter', 'poppins', 'manrope', 'dm-sans'] as const;
export const PAYMENT_METHOD_IDS = ['razorpay', 'cod', 'stripe'] as const;

// ── Reusable field types ─────────────────────────────────────────────
const text = z.string().trim().min(1, 'is required');
const optionalText = z.string().trim().default('');
const hexColor = z
  .string()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'must be a hex color like #111827');
const optionalUrl = z
  .union([z.literal(''), z.url()], { error: 'must be empty or a full URL' })
  .default('');
const href = z.string().regex(/^(\/|https?:\/\/)/, 'must start with "/" or "http(s)://"');
const countryCode = z.string().regex(/^[A-Z]{2}$/, 'must be an ISO-3166 alpha-2 code like IN');
const minorAmount = z
  .number()
  .int('must be a whole number in minor units (paise)')
  .nonnegative('cannot be negative');
const percent = z.number().min(0).max(100);

function isValidLocale(locale: string): boolean {
  try {
    return Intl.getCanonicalLocales(locale).length === 1;
  } catch {
    return false;
  }
}

function isValidTimeZone(timeZone: string): boolean {
  try {
    // eslint-disable-next-line no-restricted-syntax -- validates the name; formats nothing
    new Intl.DateTimeFormat('en', { timeZone });
    return true;
  } catch {
    return false;
  }
}

// ── Sections ─────────────────────────────────────────────────────────
const site = z.object({
  name: text,
  tagline: optionalText,
  description: optionalText,
  url: z.url({ protocol: /^https?$/, error: 'must be an absolute http(s) URL' }),
  logo: z.object({
    light: text,
    dark: z.string().optional(),
    alt: z.string().optional(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    /** Show the store name next to the logo image (turn off for wordmark logos). */
    showName: z.boolean().default(true),
  }),
  favicon: z.string().default('/brand/favicon.ico'),
  ogImage: z.string().default('/brand/og-image.png'),
});

const contact = z.object({
  email: z.email(),
  phone: text,
  whatsapp: optionalText,
  address: text,
  supportHours: optionalText,
});

const legal = z.object({
  businessName: text,
  registeredAddress: text,
  grievanceOfficer: z.object({ name: text, email: z.email(), phone: text }),
  defaultCountryOfOrigin: z.string().default('India'),
});

const social = z.object({
  instagram: optionalUrl,
  facebook: optionalUrl,
  x: optionalUrl,
  youtube: optionalUrl,
});

const theme = z.object({
  colors: z.object({
    primary: hexColor,
    primaryForeground: hexColor.default('#FFFFFF'),
    accent: hexColor.default('#E11D48'),
  }),
  radius: z
    .string()
    .regex(/^(0|\d*\.?\d+(rem|em|px))$/, 'must be a CSS length like 0.375rem')
    .default('0.375rem'),
  font: z.enum(FONT_KEYS).default('inter'),
  darkMode: z.boolean().default(false),
});

const localization = z.object({
  country: countryCode.default('IN'),
  currency: z
    .string()
    .refine((c) => Intl.supportedValuesOf('currency').includes(c), 'is not a valid ISO 4217 code')
    .default('INR'),
  locale: z.string().refine(isValidLocale, 'is not a valid locale').default('en-IN'),
  timezone: z
    .string()
    .refine(isValidTimeZone, 'is not a valid IANA time zone')
    .default('Asia/Kolkata'),
});

const productType = z.object({
  label: text,
  taxClass: text,
  sizes: z.array(text).min(1, 'needs at least one size'),
  attributes: z.array(text).default([]),
});

const catalog = z.object({
  productTypes: z.record(z.string(), productType),
  genders: z
    .array(z.enum(['men', 'women', 'kids', 'unisex']))
    .default(['men', 'women', 'kids', 'unisex']),
  colorSwatches: z.record(z.string(), hexColor).default({}),
});

const commerce = z.object({
  orderNumberPrefix: z
    .string()
    .regex(/^[A-Za-z0-9]{1,6}$/, '1–6 letters or digits')
    .default('SN'),
  // GST invoice numbers are ≤ 16 chars: credit notes are "<prefix>C/YY-YY/000000".
  invoicePrefix: z
    .string()
    .regex(
      /^[A-Za-z0-9]{1,2}$/,
      '1–2 letters or digits (GST invoice numbers are max 16 characters)',
    )
    .default('SN'),
  inventory: z
    .object({
      trackStock: z.boolean().default(true),
      allowBackorder: z.boolean().default(false),
      lowStockThreshold: z.number().int().nonnegative().default(5),
    })
    .prefault({}),
  pendingOrderTtlMinutes: z.number().int().positive().default(30),
  allowCustomerCancel: z.boolean().default(true),
});

const taxSlab = z.object({
  /** Highest taxable value per unit (paise) for this rate; omit on the last slab. */
  upToUnitValue: minorAmount.positive().optional(),
  rate: percent,
});

const taxClass = z.object({
  label: text,
  hsn: z.string().regex(/^\d{4,8}$/, 'must be a 4–8 digit HSN code'),
  slabs: z.array(taxSlab).min(1, 'needs at least one slab'),
});

const tax = z.object({
  mode: z.enum(['gst', 'simple', 'none']).default('gst'),
  pricesIncludeTax: z.boolean().default(true),
  gst: z
    .object({
      gstin: z.string().trim().toUpperCase().default(''),
      stateCode: z.string().default(''),
      classes: z.record(z.string(), taxClass).default({}),
      defaultClass: z.string().default(''),
      shippingTax: z
        .discriminatedUnion('mode', [
          z.object({ mode: z.literal('highest_item_rate') }),
          z.object({ mode: z.literal('fixed'), rate: percent }),
        ])
        .default({ mode: 'highest_item_rate' }),
    })
    .prefault({}),
  simple: z.object({ rate: percent.default(0), label: z.string().default('Tax') }).prefault({}),
});

const shippingMethod = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, 'use lowercase letters, digits and "-"'),
  label: text,
  amount: minorAmount,
  freeOver: minorAmount.optional(),
  /** Calendar days to deliver, used for the delivery estimate. */
  etaDays: z.number().int().positive().max(60).optional(),
});

const shipping = z.object({
  countries: z.array(countryCode).min(1).default(['IN']),
  rates: z.enum(['flat', 'provider']).default('flat'),
  methods: z.array(shippingMethod).default([]),
  pickup: z.object({ pincode: text, locationName: z.string().default('Primary') }),
  defaultParcel: z
    .object({
      weightGrams: z.number().positive().default(500),
      lengthCm: z.number().positive().default(30),
      breadthCm: z.number().positive().default(25),
      heightCm: z.number().positive().default(5),
    })
    .prefault({}),
  pincodeCheck: z.boolean().default(true),
  shiprocket: z
    .object({
      pickupLocation: z.string().default('Primary'),
      courierSelection: z.enum(['recommended', 'cheapest', 'fastest']).default('recommended'),
      autoCreateShipment: z.boolean().default(false),
      autoSchedulePickup: z.boolean().default(false),
    })
    .prefault({}),
});

const paymentMethod = z.object({ enabled: z.boolean().default(false), label: text });

const payments = z.object({
  razorpay: paymentMethod.prefault({ label: 'Pay online' }),
  cod: paymentMethod
    .extend({
      fee: minorAmount.default(0),
      minOrderValue: minorAmount.default(0),
      maxOrderValue: minorAmount.optional(),
    })
    .prefault({ label: 'Cash on Delivery' }),
  stripe: paymentMethod.prefault({ label: 'International cards' }),
});

const flag = z.boolean().default(false);

const features = z.object({
  guestCheckout: flag,
  wishlist: flag,
  reviews: flag,
  coupons: flag,
  newsletter: flag,
  banners: flag,
  cmsPages: flag,
  recentlyViewed: flag,
  returns: flag,
  backInStock: flag,
  analytics: flag,
});

const featureOptions = z.object({
  reviews: z
    .object({
      requirePurchase: z.boolean().default(true),
      autoApprove: z.boolean().default(false),
    })
    .prefault({}),
  returns: z
    .object({
      windowDays: z.number().int().positive().default(7),
      allowExchange: z.boolean().default(true),
      nonReturnableTag: z.string().default('non-returnable'),
      reasons: z
        .array(text)
        .min(1)
        .default([
          'Size too small',
          'Size too large',
          'Damaged or defective',
          'Different from description',
          'Changed my mind',
        ]),
    })
    .prefault({}),
  analytics: z
    .object({
      provider: z.enum(['plausible', 'ga4']).default('plausible'),
      id: z.string().default(''),
    })
    .prefault({}),
});

const providers = z.object({
  storage: z.enum(['supabase', 'local', 'gcs', 's3']).default('supabase'),
  email: z.enum(['resend', 'console', 'smtp']).default('resend'),
  shipping: z.enum(['manual', 'shiprocket']).default('manual'),
});

const auth = z.object({
  methods: z
    .array(z.enum(['email', 'google']))
    .min(1)
    .default(['email']),
  requireEmailVerification: z.boolean().default(true),
});

const link = z.object({ label: text, href });

const navigation = z.object({
  header: z.array(link).default([]),
  footer: z.array(z.object({ title: text, links: z.array(link) })).default([]),
});

const seo = z.object({
  /** Defaults to "%s | <site.name>". */
  titleTemplate: z.string().includes('%s', { error: 'must contain "%s"' }).optional(),
  /** Defaults to site.name. */
  defaultTitle: z.string().optional(),
  keywords: z.array(z.string()).default([]),
});

const notifications = z.object({ adminEmails: z.array(z.email()).default([]) });

// ── Full schema with cross-field checks ──────────────────────────────
export const siteConfigSchema = z
  .object({
    site,
    contact,
    legal,
    social: social.prefault({}),
    theme,
    localization: localization.prefault({}),
    catalog,
    commerce: commerce.prefault({}),
    tax: tax.prefault({}),
    shipping,
    payments,
    features: features.prefault({}),
    featureOptions: featureOptions.prefault({}),
    providers: providers.prefault({}),
    auth: auth.prefault({}),
    navigation: navigation.prefault({}),
    seo: seo.prefault({}),
    notifications: notifications.prefault({}),
  })
  .superRefine((cfg, ctx) => {
    const fail = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: 'custom', path, message });
    const isIndia = cfg.localization.country === 'IN';
    const { gst } = cfg.tax;

    if (cfg.tax.mode === 'gst') {
      const known = Object.keys(gst.classes);
      const listed = known.join(', ') || 'none';
      if (!known.includes(gst.defaultClass)) {
        fail(
          ['tax', 'gst', 'defaultClass'],
          `"${gst.defaultClass}" is not a tax class (${listed})`,
        );
      }
      for (const [key, type] of Object.entries(cfg.catalog.productTypes)) {
        if (!known.includes(type.taxClass)) {
          fail(
            ['catalog', 'productTypes', key, 'taxClass'],
            `"${type.taxClass}" is not defined in tax.gst.classes (${listed})`,
          );
        }
      }
      for (const [key, { slabs }] of Object.entries(gst.classes)) {
        let previousLimit = 0;
        slabs.forEach(({ upToUnitValue }, i) => {
          const path = ['tax', 'gst', 'classes', key, 'slabs', i, 'upToUnitValue'];
          if (i === slabs.length - 1) {
            if (upToUnitValue !== undefined) fail(path, 'the last slab must not have a limit');
          } else if (upToUnitValue === undefined) {
            fail(path, 'only the last slab may omit upToUnitValue');
          } else if (upToUnitValue <= previousLimit) {
            fail(path, 'slabs must be in ascending order');
          } else {
            previousLimit = upToUnitValue;
          }
        });
      }
      if (isIndia && !getStateByGstCode(gst.stateCode)) {
        fail(['tax', 'gst', 'stateCode'], `"${gst.stateCode}" is not an Indian GST state code`);
      }
      if (gst.gstin) {
        const parsed = gstinSchema.safeParse(gst.gstin);
        if (!parsed.success) {
          fail(['tax', 'gst', 'gstin'], parsed.error.issues[0]!.message);
        } else if (!gst.gstin.startsWith(gst.stateCode)) {
          fail(['tax', 'gst', 'gstin'], `must start with the seller state code ${gst.stateCode}`);
        }
      }
    }

    if (isIndia && !pincodeSchema.safeParse(cfg.shipping.pickup.pincode).success) {
      fail(['shipping', 'pickup', 'pincode'], 'must be a 6-digit PIN code');
    }
    if (cfg.shipping.rates === 'provider' && cfg.providers.shipping === 'manual') {
      fail(['shipping', 'rates'], '"provider" rates need providers.shipping other than "manual"');
    }
    if (cfg.shipping.rates === 'flat' && cfg.shipping.methods.length === 0) {
      fail(['shipping', 'methods'], 'add at least one method when rates are "flat"');
    }
    const methodIds = cfg.shipping.methods.map((m) => m.id);
    if (new Set(methodIds).size !== methodIds.length) {
      fail(['shipping', 'methods'], 'method ids must be unique');
    }

    if (!PAYMENT_METHOD_IDS.some((id) => cfg.payments[id].enabled)) {
      fail(['payments'], 'enable at least one payment method');
    }
    const { minOrderValue, maxOrderValue } = cfg.payments.cod;
    if (maxOrderValue !== undefined && maxOrderValue < minOrderValue) {
      fail(['payments', 'cod', 'maxOrderValue'], 'must be ≥ minOrderValue');
    }
  })
  // Derive name-based defaults so a rebrand only needs site.name.
  .transform((cfg) => ({
    ...cfg,
    site: {
      ...cfg.site,
      logo: { ...cfg.site.logo, alt: cfg.site.logo.alt ?? cfg.site.name },
    },
    seo: {
      ...cfg.seo,
      titleTemplate: cfg.seo.titleTemplate ?? `%s | ${cfg.site.name}`,
      defaultTitle: cfg.seo.defaultTitle ?? cfg.site.name,
    },
  }));

export type SiteConfigInput = z.input<typeof siteConfigSchema>;
export type SiteConfig = z.output<typeof siteConfigSchema>;
export type FeatureFlag = keyof SiteConfig['features'];
export type FontKey = (typeof FONT_KEYS)[number];
export type PaymentMethodId = (typeof PAYMENT_METHOD_IDS)[number];
export type ProductTypeKey = string;
export type TaxClassKey = string;

/** Validate site settings; throws an error listing every invalid key. */
export function defineConfig(input: SiteConfigInput): SiteConfig {
  const result = siteConfigSchema.safeParse(input);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  • ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid site.config.ts:\n${problems}`);
  }

  // Zod returns keys in schema order; payment methods are displayed in config order.
  const inputOrder = Object.keys(input.payments);
  const position = (id: string) => (inputOrder.includes(id) ? inputOrder.indexOf(id) : Infinity);
  const payments = Object.fromEntries(
    Object.entries(result.data.payments).sort(([a], [b]) => position(a) - position(b)),
  ) as SiteConfig['payments'];

  return { ...result.data, payments };
}
