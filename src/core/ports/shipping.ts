/**
 * Shipping providers (specs §6.4). Business code uses getShipping(); vendor code lives in
 * src/adapters/shipping. Shipment creation, tracking and webhooks are added with orders (P07/P08).
 */
export type Parcel = { weightGrams: number; lengthCm: number; breadthCm: number; heightCm: number };

export type Serviceability = {
  serviceable: boolean;
  codAvailable: boolean;
  etaDays: number | null;
};

export type RateQuote = {
  courierId: string;
  courierName: string;
  /** Paise, before free-shipping rules (the pricing engine applies those). */
  amount: number;
  etaDays: number | null;
  codAvailable: boolean;
};

export type ServiceabilityInput = { deliveryPincode: string; parcel: Parcel; cod: boolean };

export interface ShippingProvider {
  readonly id: 'manual' | 'shiprocket';
  checkServiceability(input: ServiceabilityInput): Promise<Serviceability>;
  getRates(input: ServiceabilityInput & { declaredValue: number }): Promise<RateQuote[]>;
}
