import { describe, expect, it } from 'vitest';
import { makeConfig } from '../../tests/helpers/config';
import { parseEnv, readEnvUnchecked } from './env-schema';

const base = {
  NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
  DATABASE_URL: 'postgres://db',
  BETTER_AUTH_SECRET: 'x'.repeat(32),
};

const minimal = makeConfig({
  providers: { storage: 'local', email: 'console' },
  payments: { razorpay: { enabled: false } },
});

describe('parseEnv', () => {
  it('needs only the base vars when no external provider is selected', () => {
    expect(parseEnv(base, minimal).LOCAL_STORAGE_DIR).toBe('./.storage');
  });

  it('keeps defaults when validation is skipped', () => {
    const env = readEnvUnchecked({ STORAGE_PUBLIC_BUCKET: '', STORAGE_PRIVATE_BUCKET: 'x' });
    expect(env.STORAGE_PUBLIC_BUCKET).toBe('public-assets');
    expect(env.STORAGE_PRIVATE_BUCKET).toBe('x');
    expect(env.LOCAL_STORAGE_DIR).toBe('./.storage');
  });

  it('requires provider vars only for the selected providers', () => {
    const config = makeConfig({
      providers: { storage: 'supabase', email: 'console' },
      payments: { razorpay: { enabled: false } },
    });
    expect(() => parseEnv({ ...base, SUPABASE_URL: '' }, config)).toThrow(/SUPABASE_URL/);
    expect(() => parseEnv(base, config)).not.toThrow(/RAZORPAY|RESEND/);
  });

  it('requires CRON_SECRET in production and never echoes values', () => {
    const run = () =>
      parseEnv({ ...base, NODE_ENV: 'production', BETTER_AUTH_SECRET: 'short-secret' }, minimal);
    expect(run).toThrow(/CRON_SECRET/);
    expect(run).not.toThrow(/short-secret/);
  });
});
