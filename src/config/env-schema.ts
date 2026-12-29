/** Environment variable rules, conditional on the selected providers (specs §4). Usage: parseEnv(process.env, config) */
import { z } from 'zod';
import type { SiteConfig } from './schema';

const optional = z.string().optional();

const DEFAULTS = {
  NODE_ENV: 'development',
  STORAGE_PUBLIC_BUCKET: 'public-assets',
  STORAGE_PRIVATE_BUCKET: 'private-assets',
  LOCAL_STORAGE_DIR: './.storage',
};

const envSchema = z.object({
  NODE_ENV: z.string().default(DEFAULTS.NODE_ENV),
  NEXT_PUBLIC_SITE_URL: z.url(),
  DATABASE_URL: z.string(),
  DIRECT_DATABASE_URL: optional,
  BETTER_AUTH_SECRET: z.string().min(32, 'must be at least 32 characters'),
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
  SUPABASE_URL: optional,
  SUPABASE_SECRET_KEY: optional,
  STORAGE_PUBLIC_BUCKET: z.string().default(DEFAULTS.STORAGE_PUBLIC_BUCKET),
  STORAGE_PRIVATE_BUCKET: z.string().default(DEFAULTS.STORAGE_PRIVATE_BUCKET),
  LOCAL_STORAGE_DIR: z.string().default(DEFAULTS.LOCAL_STORAGE_DIR),
  RESEND_API_KEY: optional,
  EMAIL_FROM: optional,
  SMTP_HOST: optional,
  SMTP_PORT: optional,
  SMTP_USER: optional,
  SMTP_PASS: optional,
  RAZORPAY_KEY_ID: optional,
  RAZORPAY_KEY_SECRET: optional,
  RAZORPAY_WEBHOOK_SECRET: optional,
  STRIPE_SECRET_KEY: optional,
  STRIPE_WEBHOOK_SECRET: optional,
  SHIPROCKET_EMAIL: optional,
  SHIPROCKET_PASSWORD: optional,
  SHIPROCKET_WEBHOOK_TOKEN: optional,
  ALLOW_DB_RESET: optional,
  GCS_BUCKET_PUBLIC: optional,
  GCS_BUCKET_PRIVATE: optional,
  GCP_PROJECT_ID: optional,
  GOOGLE_APPLICATION_CREDENTIALS: optional,
  S3_REGION: optional,
  S3_BUCKET_PUBLIC: optional,
  S3_BUCKET_PRIVATE: optional,
  S3_PUBLIC_URL: optional,
  S3_ENDPOINT: optional,
  AWS_ACCESS_KEY_ID: optional,
  AWS_SECRET_ACCESS_KEY: optional,
  CRON_SECRET: optional,
  /** Proxies in front of the app that append to X-Forwarded-For (default 1). */
  TRUSTED_PROXY_HOPS: optional,
  ADMIN_EMAIL: optional,
  ADMIN_PASSWORD: optional,
});

export type Env = z.output<typeof envSchema>;

/** Variables that become mandatory because of choices made in site.config.ts. */
function requiredByConfig(cfg: SiteConfig, nodeEnv: string): (keyof Env)[] {
  const byStorage = {
    supabase: ['SUPABASE_URL', 'SUPABASE_SECRET_KEY'],
    local: [],
    gcs: ['GCS_BUCKET_PUBLIC', 'GCS_BUCKET_PRIVATE', 'GCP_PROJECT_ID'],
    s3: [
      'S3_REGION',
      'S3_BUCKET_PUBLIC',
      'S3_BUCKET_PRIVATE',
      'AWS_ACCESS_KEY_ID',
      'AWS_SECRET_ACCESS_KEY',
    ],
  } satisfies Record<SiteConfig['providers']['storage'], (keyof Env)[]>;
  const byEmail = {
    resend: ['RESEND_API_KEY', 'EMAIL_FROM'],
    console: [],
    smtp: ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'EMAIL_FROM'],
  } satisfies Record<SiteConfig['providers']['email'], (keyof Env)[]>;

  const keys: (keyof Env)[] = [
    ...byStorage[cfg.providers.storage],
    ...byEmail[cfg.providers.email],
  ];
  if (cfg.providers.shipping === 'shiprocket') {
    keys.push('SHIPROCKET_EMAIL', 'SHIPROCKET_PASSWORD', 'SHIPROCKET_WEBHOOK_TOKEN');
  }
  if (cfg.payments.razorpay.enabled) {
    keys.push('RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET');
  }
  if (cfg.payments.stripe.enabled) keys.push('STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET');
  if (cfg.auth.methods.includes('google')) keys.push('GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET');
  if (nodeEnv === 'production') keys.push('CRON_SECRET');
  return keys;
}

// `KEY=` lines in .env mean "not set".
const withoutBlanks = (source: Record<string, string | undefined>) =>
  Object.fromEntries(Object.entries(source).filter(([, v]) => v !== ''));

/** Env with defaults but no validation, for the build phase and CI. */
export function readEnvUnchecked(source: Record<string, string | undefined>): Env {
  return { ...DEFAULTS, ...withoutBlanks(source) } as Env;
}

/** Validate env vars; throws listing every missing/invalid name (never values). */
export function parseEnv(source: Record<string, string | undefined>, cfg: SiteConfig): Env {
  const values = withoutBlanks(source);
  const result = envSchema.safeParse(values);
  const problems = result.success
    ? []
    : result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);

  for (const key of requiredByConfig(cfg, values.NODE_ENV ?? 'development')) {
    if (!values[key]) problems.push(`${key}: required by your site.config.ts`);
  }

  if (problems.length > 0 || !result.success) {
    throw new Error(
      `Missing or invalid environment variables (see .env.example):\n  • ${problems.join('\n  • ')}`,
    );
  }
  return result.data;
}
