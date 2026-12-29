import { describe, expect, it } from 'vitest';
import { makeConfig } from '../../tests/helpers/config';
import { contentSecurityPolicy } from './security-headers';

const options = { storageHost: 'x.supabase.co', development: false };

describe('content security policy', () => {
  it('allows third parties only when their feature is on', () => {
    const off = contentSecurityPolicy(makeConfig(), options);
    expect(off).not.toMatch(/razorpay|plausible|unsafe-eval/);
    expect(off).toContain("img-src 'self' data: blob: https://x.supabase.co;");
    expect(off).toContain("frame-ancestors 'none'");

    const on = contentSecurityPolicy(
      makeConfig({
        payments: { razorpay: { enabled: true } },
        features: { analytics: true },
        featureOptions: { analytics: { provider: 'plausible', id: 'shop.example' } },
      }),
      options,
    );
    expect(on).toContain('frame-src https://api.razorpay.com https://checkout.razorpay.com');
    expect(on).toContain('https://plausible.io');
  });
});
