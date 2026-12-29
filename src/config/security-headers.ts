/**
 * Response security headers for next.config.ts (specs §15). The CSP allows third parties only
 * when the matching feature is on. Relative imports only: next.config.ts can't resolve "@/".
 */
import type { SiteConfig } from './schema';

type Options = {
  /** Public image host of the storage provider. */
  storageHost: string | null;
  development: boolean;
};

const RAZORPAY = 'https://checkout.razorpay.com';
const RAZORPAY_API = 'https://api.razorpay.com';

const ANALYTICS = {
  plausible: { script: ['https://plausible.io'], connect: ['https://plausible.io'], img: [] },
  ga4: {
    script: ['https://www.googletagmanager.com'],
    connect: ['https://*.google-analytics.com', 'https://*.googletagmanager.com'],
    img: ['https://*.google-analytics.com', 'https://*.googletagmanager.com'],
  },
};

export function contentSecurityPolicy(
  config: SiteConfig,
  { storageHost, development }: Options,
): string {
  const razorpay = config.payments.razorpay.enabled;
  const analytics =
    config.features.analytics && config.featureOptions.analytics.id
      ? ANALYTICS[config.featureOptions.analytics.provider]
      : { script: [], connect: [], img: [] };
  const storage = storageHost ? [`https://${storageHost}`] : [];

  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    // Next.js inlines its bootstrap scripts; nonces would disable partial prerendering.
    'script-src': [
      "'self'",
      "'unsafe-inline'",
      ...(development ? ["'unsafe-eval'"] : []),
      ...(razorpay ? [RAZORPAY] : []),
      ...analytics.script,
    ],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', ...storage, ...analytics.img],
    'font-src': ["'self'"],
    'connect-src': [
      "'self'",
      ...(development ? ['ws:'] : []),
      ...(razorpay ? [RAZORPAY_API, 'https://lumberjack.razorpay.com'] : []),
      ...analytics.connect,
    ],
    'frame-src': razorpay ? [RAZORPAY_API, RAZORPAY] : ["'none'"],
    'frame-ancestors': ["'none'"],
    'form-action': ["'self'", ...(razorpay ? [RAZORPAY_API] : [])],
    'base-uri': ["'self'"],
    'object-src': ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');
}

export function securityHeaders(config: SiteConfig, options: Options) {
  const payment = config.payments.razorpay.enabled
    ? `payment=(self "${RAZORPAY_API}" "${RAZORPAY}")`
    : 'payment=(self)';
  return [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy(config, options) },
    { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: `camera=(), microphone=(), geolocation=(), ${payment}` },
  ];
}
