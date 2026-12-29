/**
 * Tells optional modules that stock went up. Call it after the change is committed: adjustments,
 * cancelled orders and received returns.
 */
import 'server-only';
import { isEnabled } from '@/config/features';
import { runAfterResponse } from '@/lib/background';

export async function announceRestock(variantIds: string[]) {
  if (!isEnabled('backInStock') || variantIds.length === 0) return;
  // Imported on demand so the catalog doesn't depend on the optional module.
  await runAfterResponse(async () => {
    const { notifyRestocked } = await import('@/modules/back-in-stock/service');
    await notifyRestocked(variantIds);
  });
}
