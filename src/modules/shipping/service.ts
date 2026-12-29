/**
 * Delivery methods for an address. Flat rates come from config; provider quotes (Shiprocket, P08)
 * arrive through getShipping() without changes here. Free-shipping thresholds are applied by the
 * pricing engine.
 */
import 'server-only';
import { getShipping } from '@/adapters/shipping';
import { config } from '@/config';
import type { Parcel } from '@/core/ports/shipping';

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

const freeOver = (methodId: string) =>
  config.shipping.methods.find((m) => m.id === methodId)?.freeOver;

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
  const shipping = getShipping();
  const input = { deliveryPincode: pincode, parcel, cod: false };
  const [serviceability, rates] = await Promise.all([
    shipping.checkServiceability({ ...input, cod: true }),
    shipping.getRates({ ...input, declaredValue }),
  ]);
  return {
    options: rates.map((rate) => ({
      id: rate.courierId,
      label: rate.courierName,
      amount: rate.amount,
      freeOver: freeOver(rate.courierId),
      etaDays: rate.etaDays ?? undefined,
    })),
    serviceable: serviceability.serviceable,
    codAvailable: serviceability.codAvailable,
  };
}
