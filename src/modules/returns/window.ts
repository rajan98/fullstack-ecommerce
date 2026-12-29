/** Return window in calendar days of the store time zone. */
import { addDaysInTz, startOfDayInTz } from '@/lib/datetime';

/**
 * The first instant after the window: delivered on day D with a 7-day window, returns are open
 * until midnight ending day D+7.
 */
export function returnDeadline(deliveredAt: Date, windowDays: number): Date {
  return startOfDayInTz(addDaysInTz(deliveredAt, windowDays + 1));
}
