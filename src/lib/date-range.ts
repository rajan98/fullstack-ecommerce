/**
 * Report date ranges as whole days in the store time zone (IST).
 * Usage: const range = parseDateRange(await searchParams) → { from, to (exclusive), fromDay, toDay }
 */
import { addDaysInTz, financialYear, parseDay, toDay } from './datetime';
import { dayParam, firstParam, oneOf, type SearchParams } from './list-params';

export const RANGE_PRESETS = {
  today: 'Today',
  '7d': '7 days',
  '30d': '30 days',
  '90d': '90 days',
  fy: 'This FY',
  custom: 'Custom',
} as const;

export type RangePreset = keyof typeof RANGE_PRESETS;
export type Bucket = 'day' | 'week' | 'month';

export type DateRange = {
  preset: RangePreset;
  /** First and last day, "YYYY-MM-DD", inclusive. */
  fromDay: string;
  toDay: string;
  from: Date;
  /** Exclusive: midnight after the last day. */
  to: Date;
};

const MAX_DAYS = 3 * 366;
const PRESET_DAYS = { today: 1, '7d': 7, '30d': 30, '90d': 90 };

const shiftDay = (day: string, days: number) => toDay(addDaysInTz(parseDay(day), days));
const daysBetween = (from: Date, to: Date) => Math.round((+to - +from) / 86_400_000);

/** The range chosen in the URL (?range=30d, or ?range=custom&from=…&to=…); 30 days by default. */
export function parseDateRange(query: SearchParams, now = new Date()): DateRange {
  let preset = oneOf(firstParam(query.range), Object.keys(RANGE_PRESETS) as RangePreset[]) ?? '30d';
  const today = toDay(now);
  let fromDay = today;
  let lastDay = today;

  if (preset === 'custom') {
    const from = dayParam(query.from);
    const to = dayParam(query.to) ?? today;
    if (from && from <= to && daysBetween(parseDay(from), parseDay(to)) < MAX_DAYS) {
      [fromDay, lastDay] = [from, to];
    } else {
      preset = '30d';
    }
  }
  if (preset === 'fy') fromDay = `20${financialYear(now).slice(0, 2)}-04-01`;
  else if (preset !== 'custom') fromDay = shiftDay(today, 1 - PRESET_DAYS[preset]);

  return {
    preset,
    fromDay,
    toDay: lastDay,
    from: parseDay(fromDay),
    to: parseDay(shiftDay(lastDay, 1)),
  };
}

/** The same number of days immediately before, for comparisons. */
export function previousRange({ from, to }: Pick<DateRange, 'from' | 'to'>) {
  return { from: addDaysInTz(from, -daysBetween(from, to)), to: from };
}

/** Chart granularity that keeps a readable number of points. */
export function bucketOf({ from, to }: Pick<DateRange, 'from' | 'to'>): Bucket {
  const days = daysBetween(from, to);
  return days <= 31 ? 'day' : days <= 183 ? 'week' : 'month';
}

/** First day of the bucket a day belongs to; weeks start on Monday (as Postgres date_trunc). */
export function bucketStart(day: string, bucket: Bucket): string {
  if (bucket === 'month') return `${day.slice(0, 7)}-01`;
  if (bucket === 'day') return day;
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return shiftDay(day, -((weekday + 6) % 7));
}

/** Every bucket in the range, so charts show empty periods as zero. */
export function bucketKeys(range: Pick<DateRange, 'fromDay' | 'toDay'>, bucket: Bucket): string[] {
  const keys = new Set<string>();
  for (let day = range.fromDay; day <= range.toDay; day = shiftDay(day, 1)) {
    keys.add(bucketStart(day, bucket));
  }
  return [...keys];
}
