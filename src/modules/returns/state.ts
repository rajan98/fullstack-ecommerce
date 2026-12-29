/** Return and exchange statuses and transitions (specs §12.1). */

export const RETURN_TYPES = ['return', 'exchange'] as const;
export type RequestType = (typeof RETURN_TYPES)[number];

export const RETURN_STATUSES = [
  'requested',
  'approved',
  'rejected',
  'pickup_scheduled',
  'received',
  'refunded',
  'exchanged',
  'closed',
] as const;
export type ReturnStatus = (typeof RETURN_STATUSES)[number];

const TRANSITIONS: Record<ReturnStatus, readonly ReturnStatus[]> = {
  requested: ['approved', 'rejected'],
  // Buyers may send the parcel themselves, skipping the pickup.
  approved: ['pickup_scheduled', 'received'],
  pickup_scheduled: ['received'],
  received: ['refunded', 'exchanged'],
  refunded: ['closed'],
  exchanged: ['closed'],
  rejected: [],
  closed: [],
};

/** Statuses a request of this type can move to next. */
export function nextActions(from: ReturnStatus, type: RequestType): ReturnStatus[] {
  const wrongOutcome: ReturnStatus = type === 'return' ? 'exchanged' : 'refunded';
  return TRANSITIONS[from].filter((to) => to !== wrongOutcome);
}

export function canTransition(from: ReturnStatus, to: ReturnStatus, type: RequestType): boolean {
  return nextActions(from, type).includes(to);
}
