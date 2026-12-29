/**
 * Optional "from day … to day" windows (coupons, banners), in the store time zone and inclusive of
 * both days. Usage: toSchedule(input) → { startsAt, endsAt } for the database.
 */
import { z } from 'zod';
import type { StatusTone } from '@/components/shared/admin/StatusBadge';
import { addDaysInTz, formatDate, parseDay, toDay } from './datetime';

/** A date input's value: "" or "YYYY-MM-DD". */
export const dayFieldSchema = z.union([z.literal(''), z.iso.date()], { error: 'Pick a date' });

export function checkDayOrder(
  { startsOn, endsOn }: { startsOn: string; endsOn: string },
  ctx: z.RefinementCtx,
) {
  if (startsOn && endsOn && endsOn < startsOn) {
    ctx.addIssue({ code: 'custom', path: ['endsOn'], message: 'Ends before it starts' });
  }
}

export const toSchedule = ({ startsOn, endsOn }: { startsOn: string; endsOn: string }) => ({
  startsAt: startsOn ? parseDay(startsOn) : null,
  /** Exclusive. */
  endsAt: endsOn ? addDaysInTz(parseDay(endsOn), 1) : null,
});

export const toDays = ({ startsAt, endsAt }: { startsAt: Date | null; endsAt: Date | null }) => ({
  startsOn: startsAt ? toDay(startsAt) : '',
  endsOn: endsAt ? toDay(endsAt.getTime() - 1) : '',
});

export const isLive = (
  { startsAt, endsAt }: { startsAt: Date | null; endsAt: Date | null },
  now = new Date(),
) => (!startsAt || now >= startsAt) && (!endsAt || now < endsAt);

type Window = { startsAt: Date | null; endsAt: Date | null };

/** e.g. "1 Dec 2026 – 31 Dec 2026", "Until 31 Dec 2026" or "Always". */
export function describeSchedule({ startsAt, endsAt }: Window): string {
  const from = startsAt && formatDate(startsAt);
  const to = endsAt && formatDate(endsAt.getTime() - 1);
  if (from && to) return `${from} – ${to}`;
  if (from) return `From ${from}`;
  return to ? `Until ${to}` : 'Always';
}

/** Admin badge for a scheduled item. */
export function scheduleStatus(
  item: Window & { isActive: boolean },
  now = new Date(),
): { label: string; tone: StatusTone } {
  if (!item.isActive) return { label: 'Off', tone: 'neutral' };
  if (isLive(item, now)) return { label: 'Live', tone: 'success' };
  return item.startsAt && now < item.startsAt
    ? { label: 'Scheduled', tone: 'warning' }
    : { label: 'Ended', tone: 'neutral' };
}
