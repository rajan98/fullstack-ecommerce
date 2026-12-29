/**
 * Server actions reject when the request itself fails (offline, server restart). Turn that into an
 * ordinary error result so the cart shows a toast instead of the error page.
 */
import type { ActionResult } from '@/core/types';

export const safely = <T>(request: Promise<ActionResult<T>>): Promise<ActionResult<T>> =>
  request.catch(() => ({
    ok: false,
    error: 'Could not reach the store. Check your connection and try again.',
  }));
