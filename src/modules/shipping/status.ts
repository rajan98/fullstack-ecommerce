/** How courier news moves a shipment forward (pure), and labels for the UI. */
import type { StatusTone } from '@/components/shared/admin/StatusBadge';
import type { ShipmentStatus } from '@/core/ports/shipping';
import type { TrackingEvent } from '@/core/types';

const PROGRESS: ShipmentStatus[] = [
  'created',
  'pickup_scheduled',
  'picked_up',
  'in_transit',
  'out_for_delivery',
  'delivered',
];

const FINAL: ShipmentStatus[] = ['delivered', 'cancelled', 'rto'];

/** The parcel left the store (the order counts as shipped). */
export const ON_ITS_WAY: ShipmentStatus[] = [
  'picked_up',
  'in_transit',
  'out_for_delivery',
  'delivered',
];

/** Still worth asking the courier about. */
export const TRACKABLE: ShipmentStatus[] = [
  'created',
  'pickup_scheduled',
  'picked_up',
  'in_transit',
  'out_for_delivery',
  'exception',
];

/**
 * The status after some courier news. Updates can arrive twice or out of order, so progress never
 * goes backwards and final states stay.
 */
export function nextStatus(
  current: ShipmentStatus,
  incoming: ShipmentStatus | null,
): ShipmentStatus {
  if (!incoming || FINAL.includes(current)) return current;
  if (['rto', 'cancelled', 'exception'].includes(incoming) || current === 'exception') {
    return incoming;
  }
  return PROGRESS.indexOf(incoming) > PROGRESS.indexOf(current) ? incoming : current;
}

/** Adds new scans, oldest first; repeats are dropped. */
export function mergeEvents(saved: TrackingEvent[], incoming: TrackingEvent[]): TrackingEvent[] {
  const byKey = new Map(
    [...saved, ...incoming].map((e) => [`${e.at}|${e.status}|${e.message}`, e]),
  );
  return [...byKey.values()].sort((a, b) => a.at.localeCompare(b.at)).slice(-200);
}

export const SHIPMENT_LABELS: Record<ShipmentStatus, string> = {
  created: 'Booked',
  pickup_scheduled: 'Pickup scheduled',
  picked_up: 'Picked up',
  in_transit: 'In transit',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  rto: 'Returning to store',
  cancelled: 'Cancelled',
  exception: 'Needs attention',
};

export const SHIPMENT_TONES: Record<ShipmentStatus, StatusTone> = {
  created: 'neutral',
  pickup_scheduled: 'warning',
  picked_up: 'warning',
  in_transit: 'warning',
  out_for_delivery: 'warning',
  delivered: 'success',
  rto: 'danger',
  cancelled: 'neutral',
  exception: 'danger',
};
