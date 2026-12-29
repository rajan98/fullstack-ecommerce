/**
 * Server actions reject when the request itself fails (offline, server restart). Turn that into an
 * ordinary error result so the UI shows a toast instead of the error page.
 * Usage: const result = await safely(someAction(input))
 */
import { unstable_rethrow } from 'next/navigation';
import type { ActionResult } from '@/core/types';

export const safely = <T>(request: Promise<ActionResult<T>>): Promise<ActionResult<T>> =>
  request.catch((error: unknown) => {
    unstable_rethrow(error); // redirect() in an action rejects the promise while navigating
    return { ok: false, error: 'Could not reach the store. Check your connection and try again.' };
  });
