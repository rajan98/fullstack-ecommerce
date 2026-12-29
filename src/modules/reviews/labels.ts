/** Review choices, shared by the schema, forms and pages. */
import type { StatusTone } from '@/components/shared/admin/StatusBadge';

export const REVIEW_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const REVIEW_TONES: Record<ReviewStatus, StatusTone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

export const REVIEW_FITS = ['runs_small', 'true_to_size', 'runs_large'] as const;
export type ReviewFit = (typeof REVIEW_FITS)[number];

export const FIT_LABELS: Record<ReviewFit, string> = {
  runs_small: 'Runs small',
  true_to_size: 'True to size',
  runs_large: 'Runs large',
};
