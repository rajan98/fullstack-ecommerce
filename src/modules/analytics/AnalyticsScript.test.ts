import { describe, expect, it, vi } from 'vitest';
import { withConfig } from '../../../tests/helpers/config';

async function script(analytics: boolean, environment: string) {
  const { AnalyticsScript } = await withConfig(
    { features: { analytics }, featureOptions: { analytics: { id: 'shop.example' } } },
    () => import('./AnalyticsScript'),
  );
  // Stubbed after the import: React's JSX runtime is picked when modules load.
  vi.stubEnv('NODE_ENV', environment);
  const rendered = AnalyticsScript();
  vi.unstubAllEnvs();
  return rendered;
}

describe('AnalyticsScript', () => {
  it('loads only when enabled and in production', async () => {
    expect(await script(true, 'production')).not.toBeNull();
    expect(await script(true, 'development')).toBeNull();
    expect(await script(false, 'production')).toBeNull();
  });
});
