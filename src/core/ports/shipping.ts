/**
 * Shipping providers (specs §6.4). Business code uses getShipping(); vendor code lives in
 * src/adapters/shipping. Adapters convert paise, grams and time zones at this boundary.
 */
import type { OrderAddress, TrackingEvent } from '../types';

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

export type RatesInput = ServiceabilityInput & {
  /** Paise. */
  declaredValue: number;
};

export type ShipmentStatus =
  | 'created'
  | 'pickup_scheduled'
  | 'picked_up'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'rto'
  | 'cancelled'
  | 'exception';

export type CreateShipmentInput = {
  orderId: string;
  orderNumber: string;
  /** The vendor's id for this booking; new after a cancellation (orderNumber, then -2, -3…). */
  reference: string;
  orderDate: Date;
  email: string;
  paymentMode: 'prepaid' | 'cod';
  /** Paise the courier collects; 0 when already paid. */
  codAmount: number;
  /** Paise, the parcel's value including charges. */
  orderValue: number;
  shippingAddress: OrderAddress;
  items: { name: string; sku: string; quantity: number; unitPrice: number; hsn: string | null }[];
  parcel: Parcel;
  /** A quote's courierId; the provider picks when empty. */
  courierId?: string;
  /** Entered by staff for the manual adapter. */
  manual?: { carrier: string; trackingNumber: string; trackingUrl?: string };
};

export type ShipmentResult = {
  providerShipmentId: string;
  providerOrderId?: string;
  awb: string;
  courierName: string;
  trackingUrl?: string;
};

export type ShipmentRef = { providerShipmentId: string; providerOrderId?: string; awb: string };

/** News about a shipment from a webhook or a tracking lookup. */
export type TrackingUpdate = {
  awb: string;
  /** null when the news doesn't change where the parcel is. */
  status: ShipmentStatus | null;
  events: TrackingEvent[];
};

export interface ShippingProvider {
  readonly id: 'manual' | 'shiprocket';
  /** Books couriers and reports tracking. When false, staff ship and type the AWB in. */
  readonly automated: boolean;
  checkServiceability(input: ServiceabilityInput): Promise<Serviceability>;
  /** The preferred courier comes first. */
  getRates(input: RatesInput): Promise<RateQuote[]>;
  createShipment(input: CreateShipmentInput): Promise<ShipmentResult>;
  /** `retry` asks again after a failed pickup. */
  schedulePickup(shipment: ShipmentRef, retry?: boolean): Promise<{ scheduledAt: Date | null }>;
  /** URL of one printable PDF with the labels of all the shipments. */
  getLabelUrl(shipments: ShipmentRef[]): Promise<string>;
  /** null when the courier has no news yet. */
  track(awb: string): Promise<TrackingUpdate | null>;
  /**
   * Verifies the caller and reads the update; throws when not authentic. null for requests that
   * carry no shipment news (e.g. the vendor's "test this URL" call).
   */
  parseWebhook(rawBody: string, headers: Headers): TrackingUpdate | null;
  cancelShipment(shipment: ShipmentRef): Promise<void>;
  /** Throws when the account isn't set up correctly (used by `pnpm run doctor`). */
  checkSetup?(): Promise<void>;
}
