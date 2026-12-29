/** Run code against a modified site config. Usage: await withConfig({ features: { wishlist: false } }, () => import('@/config/features')) */
import { vi } from 'vitest';
import { defineConfig, type SiteConfig, type SiteConfigInput } from '@/config/schema';
import baseConfig from '../../site.config';

type DeepPartial<T> = T extends unknown[]
  ? T
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T;

export type ConfigOverrides = DeepPartial<SiteConfigInput>;

function merge(base: unknown, override: unknown): unknown {
  if (override === undefined) return base;
  const isObject = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);
  if (!isObject(base) || !isObject(override)) return override;
  const keys = new Set([...Object.keys(base), ...Object.keys(override)]);
  return Object.fromEntries([...keys].map((k) => [k, merge(base[k], override[k])]));
}

/** The project config with overrides applied and re-validated. Arrays are replaced, not merged. */
export function makeConfig(overrides: ConfigOverrides = {}): SiteConfig {
  // site.config.ts exports the parsed result; drop derived defaults so they are recomputed.
  const { site, seo } = baseConfig;
  const base = {
    ...baseConfig,
    site: { ...site, logo: { ...site.logo, alt: undefined } },
    seo: { keywords: seo.keywords },
  };
  return defineConfig(merge(base, overrides) as SiteConfigInput);
}

/** Load modules (via `load`) that see the overridden config instead of site.config.ts. */
export async function withConfig<T>(
  overrides: ConfigOverrides,
  load: () => Promise<T>,
): Promise<T> {
  vi.resetModules();
  const config = makeConfig(overrides);
  vi.doMock('@/config', () => ({ config }));
  try {
    return await load();
  } finally {
    vi.doUnmock('@/config');
  }
}
