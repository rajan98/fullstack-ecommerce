/**
 * Delivery methods for an address, and shipping orders through the configured provider. Flat rates
 * come from config; provider quotes (Shiprocket, P08) arrive through getShipping() without changes
 * here. Free-shipping thresholds are applied by the pricing engine.
 */
import 'server-only';
import { and, eq, ne } from 'drizzle-orm';
import { getShipping } from '@/adapters/shipping';
import { config } from '@/config';
import { ConflictError } from '@/core/errors';
import type { CreateShipmentInput, Parcel } from '@/core/ports/shipping';
import { db, type Tx } from '@/db/client';
import { shipments } from '@/db/schema';
import { addOrderEvent } from '@/modules/orders/events';
import { startProcessing } from '@/modules/orders/fulfilment';
import { activeShipment } from '@/modules/orders/notify';
import { getOrder, transition, type OrderWithItems } from '@/modules/orders/service';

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

export type TrackingDetails = { carrier: string; trackingNumber: string; trackingUrl?: string };

function shipmentInput(order: OrderWithItems, manual: TrackingDetails): CreateShipmentInput {
  const { weightGrams, ...dimensions } = config.shipping.defaultParcel;
  const quantity = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const cod = order.paymentProvider === 'cod' && order.paymentStatus !== 'paid';
  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    orderDate: order.placedAt,
    paymentMode: cod ? 'cod' : 'prepaid',
    codAmount: cod ? order.total : 0,
    shippingAddress: order.shippingAddress,
    items: order.items.map((item) => ({
      name: item.productName,
      sku: item.sku,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      hsn: item.hsnCode,
    })),
    parcel: { ...dimensions, weightGrams: weightGrams * Math.max(quantity, 1) },
    subTotal: order.subtotal,
    manual,
  };
}

/**
 * Ship a confirmed or processing order (it moves to "shipped"), or replace the tracking details of
 * a shipped one.
 */
export async function createShipmentForOrder(
  orderId: string,
  tracking: TrackingDetails,
  actorId: string,
) {
  const order = await getOrder(orderId);
  if (!['confirmed', 'processing', 'shipped'].includes(order.status)) {
    throw new ConflictError('Only confirmed orders can be shipped');
  }
  const shipping = getShipping();
  const result = await shipping.createShipment(shipmentInput(order, tracking));
  const replaced = order.status === 'shipped' ? await activeShipment(orderId) : null;

  const save = async (tx: Tx) => {
    await tx
      .update(shipments)
      .set({ status: 'cancelled' })
      .where(and(eq(shipments.orderId, orderId), ne(shipments.status, 'cancelled')));
    await tx.insert(shipments).values({
      orderId,
      provider: shipping.id,
      providerShipmentId: result.providerShipmentId,
      providerOrderId: result.providerOrderId,
      carrier: result.courierName,
      awb: result.awb,
      trackingUrl: result.trackingUrl,
      shippedAt: new Date(),
    });
    await addOrderEvent(
      {
        orderId,
        type: 'shipment',
        message: `${replaced ? 'Tracking updated' : 'Tracking added'}: ${result.courierName} ${result.awb}`,
        actorId,
      },
      tx,
    );
  };

  if (order.status === 'shipped') {
    await db.transaction(save);
    if (replaced) await shipping.cancelShipment({ awb: replaced.awb });
    return;
  }
  if (order.status === 'confirmed') await startProcessing(orderId, actorId);
  await transition(orderId, 'shipped', { actorId, apply: save });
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
