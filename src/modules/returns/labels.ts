/** Labels and badge colors for return states. */
import type { StatusTone } from '@/components/shared/admin/StatusBadge';
import type { ReturnStatus } from './state';

export const RETURN_TONES: Record<ReturnStatus, StatusTone> = {
  requested: 'warning',
  approved: 'warning',
  rejected: 'danger',
  pickup_scheduled: 'warning',
  received: 'warning',
  refunded: 'success',
  exchanged: 'success',
  closed: 'neutral',
};
