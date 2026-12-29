/** Validated store settings (safe on client and server). Usage: import { config } from '@/config' */
import siteConfig from '../../site.config';

/** The validated, read-only site configuration. */
export const config = Object.freeze(siteConfig);

export type {
  FeatureFlag,
  PaymentMethodId,
  ProductTypeKey,
  SiteConfig,
  TaxClassKey,
} from './schema';
