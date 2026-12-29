/**
 * Shiprocket shipment status ids → ShipmentStatus, from
 * apidocs.shiprocket.in/guides/tracking-statuses. Use `shipment_status_id` / `sr-status`, never
 * the webhook's `current_status_id`, which is an order status with a different id list.
 * Unlisted ids (e.g. cancellation requested) leave the status unchanged.
 */
import type { ShipmentStatus } from '@/core/ports/shipping';

const STATUS_IDS: Record<ShipmentStatus, number[]> = {
  // AWB assigned, label, manifest, booked, fulfilment-centre packing, rider assigned.
  created: [1, 2, 5, 52, 59, 60, 61, 62, 63, 67, 79],
  // Pickup generated/queued/rescheduled/booked, out for pickup.
  pickup_scheduled: [3, 4, 15, 19, 27],
  picked_up: [42, 51],
  // Shipped, in transit, delayed, hubs, customs and flights.
  in_transit: [6, 18, 22, 38, 39, 48, 49, 50, 54, 55, 56, 57],
  out_for_delivery: [17],
  delivered: [7, 26],
  cancelled: [8, 45],
  // Every return-to-origin stage.
  rto: [9, 10, 14, 40, 41, 46, 74, 78],
  // Lost, pickup error/exception, undelivered, partial, destroyed, damaged, untraceable, held.
  exception: [12, 13, 20, 21, 23, 24, 25, 44, 71, 72, 73, 76, 77],
};

const BY_ID = new Map(
  Object.entries(STATUS_IDS).flatMap(([status, ids]) =>
    ids.map((id) => [id, status as ShipmentStatus] as const),
  ),
);

/** Accepts numbers, numeric strings and "NA". */
export const mapShiprocketStatus = (id: unknown): ShipmentStatus | null =>
  BY_ID.get(Number(id)) ?? null;
