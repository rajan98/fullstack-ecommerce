import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import { GET as suggest } from '../../src/app/api/search/suggest/route';
import { GET as serviceability } from '../../src/app/api/shipping/serviceability/route';

// The suggestion query needs a database; only input handling is tested here.
const suggestProducts = vi.hoisted(() => vi.fn(async () => []));
vi.mock('@/modules/catalog/storefront', () => ({ suggestProducts }));

// Counting needs a database too (src/lib/rate-limit.test.ts).
const limitRequest = vi.hoisted(() => vi.fn(async () => 0));
vi.mock('@/lib/rate-limit', () => ({
  limitRequest,
  tooManyRequests: () => new Response(null, { status: 429 }),
}));

// The real factory needs the environment; CI has none.
vi.mock('@/adapters/shipping', async () => {
  const { createManualShipping } = await import('../../src/adapters/shipping/manual');
  const { config } = await import('@/config');
  const manual = createManualShipping({
    countries: config.shipping.countries,
    methods: config.shipping.methods,
    codEnabled: true,
  });
  return { getShipping: () => manual, getFlatShipping: () => manual };
});

const request = (path: string) => new NextRequest(`http://localhost${path}`);

describe('/api/shipping/serviceability', () => {
  it('rejects a bad PIN', async () => {
    const response = await serviceability(request('/api/shipping/serviceability?pincode=12'));
    expect(response.status).toBe(400);
  });

  it('answers with a delivery date', async () => {
    const response = await serviceability(request('/api/shipping/serviceability?pincode=560001'));
    expect(await response.json()).toMatchObject({
      serviceable: true,
      etaText: expect.stringMatching(/^Delivery by \w{3}, \d{1,2} \w{3}$/),
    });
  });
});

describe('/api/search/suggest', () => {
  it('requires 1–100 characters', async () => {
    for (const q of ['', '   ', 'x'.repeat(101)]) {
      const response = await suggest(request(`/api/search/suggest?q=${encodeURIComponent(q)}`));
      expect(response.status).toBe(400);
    }
    expect(suggestProducts).not.toHaveBeenCalled();
    await suggest(request('/api/search/suggest?q=%20tee%20'));
    expect(suggestProducts).toHaveBeenCalledWith('tee');
  });

  it('answers 429 over the limit', async () => {
    limitRequest.mockResolvedValueOnce(30);
    expect((await suggest(request('/api/search/suggest?q=tee'))).status).toBe(429);
  });
});
