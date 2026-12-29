/**
 * Shipping providers (specs §6.4). Business code uses getShipping(); vendor code lives in
 * src/adapters/shipping. Tracking sync and webhooks arrive with Shiprocket (P08).
 */
import type { OrderAddress } from '../types';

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
  orderDate: Date;
  paymentMode: 'prepaid' | 'cod';
  codAmount: number;
  shippingAddress: OrderAddress;
  items: { name: string; sku: string; quantity: number; unitPrice: number; hsn: string | null }[];
  parcel: Parcel;
  subTotal: number;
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

export interface ShippingProvider {
  readonly id: 'manual' | 'shiprocket';
  checkServiceability(input: ServiceabilityInput): Promise<Serviceability>;
  getRates(input: ServiceabilityInput & { declaredValue: number }): Promise<RateQuote[]>;
  createShipment(input: CreateShipmentInput): Promise<ShipmentResult>;
  cancelShipment(input: { providerOrderId?: string; awb: string }): Promise<void>;
}
