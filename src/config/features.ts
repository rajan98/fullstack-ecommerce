/** Feature-flag helpers driven by config.features (specs §5). Usage: if (isEnabled('wishlist')) ... */
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { config } from '@/config';
import type { FeatureFlag } from './schema';

/** True when the feature is turned on in site.config.ts. */
export function isEnabled(flag: FeatureFlag): boolean {
  return config.features[flag];
}

/** For pages/layouts: render the 404 page when the feature is off. */
export function requireFeature(flag: FeatureFlag): void {
  if (!isEnabled(flag)) notFound();
}

/** Render children only when the feature is on. */
export function FeatureGate({ flag, children }: { flag: FeatureFlag; children: ReactNode }) {
  return isEnabled(flag) ? children : null;
}
