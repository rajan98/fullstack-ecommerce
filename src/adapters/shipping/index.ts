/** Shipping factory: picks the adapter from config.providers.shipping. */
import 'server-only';
import { config } from '@/config';
import type { ShippingProvider } from '@/core/ports/shipping';
import { createManualShipping } from './manual';

let instance: ShippingProvider | undefined;

function create(): ShippingProvider {
  const provider = config.providers.shipping;
  switch (provider) {
    case 'manual':
      return createManualShipping({
        countries: config.shipping.countries,
        methods: config.shipping.methods,
        codEnabled: config.payments.cod.enabled,
      });
    default:
      throw new Error(`Shipping provider "${provider}" is not built yet (Phase 08).`);
  }
}

/** The configured shipping provider (created once). */
export function getShipping(): ShippingProvider {
  instance ??= create();
  return instance;
}
