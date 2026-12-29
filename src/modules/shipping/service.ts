/**
 * Delivery checks and methods for an address. Flat rates come from config; with
 * shipping.rates = 'provider' the courier's live quotes are offered. If the courier API fails,
 * buyers get the flat rates instead: an outage never blocks checkout.
 */
import 'server-only';
import { getFlatShipping, getShipping } from '@/adapters/shipping';
import { config } from '@/config';
import type {
  Parcel,
  RateQuote,
  ServiceabilityInput,
  ShippingProvider,
} from '@/core/ports/shipping';
import { logger } from '@/lib/logger';

export type ShippingOption = {
  id: string;
  label: string;
  amount: number;
  freeOver?: number;
  etaDays?: number;
};

export type ShippingOptions = {
  options: ShippingOption[];
  /** null until a PIN code is given. */
  serviceable: boolean | null;
  codAvailable: boolean | null;
};

/** One parcel holding all the items; an item without a weight counts as the default parcel. */
export function parcelFor(lines: { weightGrams: number | null; quantity: number }[]): Parcel {
  const { weightGrams, ...dimensions } = config.shipping.defaultParcel;
  const total = lines.reduce((g, l) => g + (l.weightGrams ?? weightGrams) * l.quantity, 0);
  return { ...dimensions, weightGrams: total || weightGrams };
}

async function withFallback<T>(request: (shipping: ShippingProvider) => Promise<T>): Promise<T> {
  const shipping = getShipping();
  try {
    return await request(shipping);
  } catch (error) {
    if (!shipping.automated) throw error;
    logger.error('Courier check failed, using flat rates', { error });
    return request(getFlatShipping());
  }
}

/** Used by the product page's PIN code check. */
export const checkDelivery = (input: ServiceabilityInput) =>
  withFallback((shipping) => shipping.checkServiceability(input));

/** The preferred courier, plus the cheapest and the fastest when they differ. */
function courierOptions(rates: RateQuote[]): ShippingOption[] {
  const [preferred] = rates;
  if (!preferred) return [];
  const days = (rate: RateQuote) => rate.etaDays ?? Number.MAX_SAFE_INTEGER;
  const cheapest = rates.reduce((best, r) => (r.amount < best.amount ? r : best));
  const fastest = rates.reduce((best, r) => (days(r) < days(best) ? r : best));
  return [...new Set([preferred, cheapest, fastest])].map((rate, index) => ({
    id: rate.courierId,
    label: rate.courierName,
    amount: rate.amount,
    etaDays: rate.etaDays ?? undefined,
    // The default method's free-delivery offer applies to the preferred courier.
    freeOver: index === 0 ? config.shipping.methods[0]?.freeOver : undefined,
  }));
}

export async function getAvailableShippingMethods({
  pincode,
  parcel,
  declaredValue,
}: {
  pincode?: string;
  parcel: Parcel;
  declaredValue: number;
}): Promise<ShippingOptions> {
  if (!pincode) {
    return { options: config.shipping.methods, serviceable: null, codAvailable: null };
  }
  return withFallback(async (shipping) => {
    const input = { deliveryPincode: pincode, parcel, cod: false };
    const { serviceable, codAvailable } = await shipping.checkServiceability({
      ...input,
      cod: true,
    });
    let options: ShippingOption[] = serviceable ? config.shipping.methods : [];
    if (serviceable && shipping.automated && config.shipping.rates === 'provider') {
      const quotes = courierOptions(await shipping.getRates({ ...input, declaredValue }));
      if (quotes.length) options = quotes;
    }
    return { options, serviceable, codAvailable };
  });
}
