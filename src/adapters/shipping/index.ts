/** Shipping factory: picks the adapter from config.providers.shipping. */
import 'server-only';
import { config } from '@/config';
import { env } from '@/config/env';
import type { ShippingProvider } from '@/core/ports/shipping';
import { createManualShipping } from './manual';
import { createShiprocketShipping } from './shiprocket';
import { databaseTokenStore } from './token-store';

let instance: ShippingProvider | undefined;

/** Flat rates from config, any valid PIN. Also the fallback when a courier API is down. */
export const getFlatShipping = (): ShippingProvider =>
  createManualShipping({
    countries: config.shipping.countries,
    methods: config.shipping.methods,
    codEnabled: config.payments.cod.enabled,
  });

function create(): ShippingProvider {
  const provider = config.providers.shipping;
  switch (provider) {
    case 'manual':
      return getFlatShipping();
    case 'shiprocket':
      return createShiprocketShipping({
        email: env.SHIPROCKET_EMAIL!,
        password: env.SHIPROCKET_PASSWORD!,
        webhookToken: env.SHIPROCKET_WEBHOOK_TOKEN!,
        pickupLocation: config.shipping.shiprocket.pickupLocation,
        pickupPincode: config.shipping.pickup.pincode,
        courierSelection: config.shipping.shiprocket.courierSelection,
        codEnabled: config.payments.cod.enabled,
        tokenStore: databaseTokenStore('shiprocket'),
      });
  }
}

/** The configured shipping provider (created once). */
export function getShipping(): ShippingProvider {
  instance ??= create();
  return instance;
}
