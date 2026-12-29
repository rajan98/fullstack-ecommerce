/**
 * Slow follow-ups (courier calls, bulk emails) that shouldn't delay the response.
 * Usage: await runAfterResponse(() => notifyRestocked(ids))
 */
import 'server-only';
import { after } from 'next/server';
import { logger } from './logger';

/** Runs `task` after the response is sent (now, outside a request). Failures are only logged. */
export async function runAfterResponse(task: () => Promise<unknown>): Promise<void> {
  const safely = async () => {
    try {
      await task();
    } catch (error) {
      logger.error('Background task failed', { error });
    }
  };
  try {
    after(safely);
  } catch {
    await safely(); // e.g. a script or a test
  }
}
