/** Date display and day math in the store time zone (IST). Usage: formatDateTime(order.placedAt) → "29 Dec 2026, 4:30 pm" */
import { config } from '@/config';

type DateInput = Date | string | number;

const timeZone = () => config.localization.timezone;

function format(date: DateInput, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(config.localization.locale, {
    timeZone: timeZone(),
    ...options,
  }).format(new Date(date));
}

/** e.g. "29 Dec 2026". */
export function formatDate(date: DateInput): string {
  return format(date, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** e.g. "Fri, 3 Jan". */
export function formatDayMonth(date: DateInput): string {
  return format(date, { weekday: 'short', day: 'numeric', month: 'short' });
}

/** e.g. "2026". */
export const formatYear = (date: DateInput) => format(date, { year: 'numeric' });

/** e.g. "Dec 2026". */
export function formatMonth(date: DateInput): string {
  return format(date, { month: 'short', year: 'numeric' });
}

/** e.g. "29 Dec 2026, 4:30 pm". */
export function formatDateTime(date: DateInput): string {
  return format(date, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 86_400],
  ['month', 30 * 86_400],
  ['week', 7 * 86_400],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
];

/** e.g. "2 hours ago", "in 3 days". */
export function formatRelative(date: DateInput, now: DateInput = new Date()): string {
  const seconds = (new Date(date).getTime() - new Date(now).getTime()) / 1000;
  const formatter = new Intl.RelativeTimeFormat(config.localization.locale, { numeric: 'auto' });
  for (const [unit, size] of RELATIVE_UNITS) {
    if (Math.abs(seconds) >= size) return formatter.format(Math.trunc(seconds / size), unit);
  }
  return formatter.format(Math.trunc(seconds), 'second');
}

/** Calendar fields of an instant in the store time zone. */
function zonedParts(date: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timeZone(),
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)!.value);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  };
}

/** e.g. "2026-12-29 16:30", for APIs that take local times without an offset. */
export function formatLocalDateTime(date: DateInput): string {
  const p = zonedParts(new Date(date));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${p.year}-${pad(p.month)}-${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}`;
}

/** UTC offset of the store time zone at an instant, in ms. */
function offsetAt(instant: number): number {
  const p = zonedParts(new Date(instant));
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/** Convert a wall-clock time (expressed as if it were UTC) to the real instant. */
function fromZonedTime(wallClock: number): Date {
  const firstGuess = wallClock - offsetAt(wallClock);
  return new Date(wallClock - offsetAt(firstGuess)); // second pass handles DST edges
}

/** The instant when the date's calendar day starts in the store time zone. */
export function startOfDayInTz(date: DateInput): Date {
  const { year, month, day } = zonedParts(new Date(date));
  return fromZonedTime(Date.UTC(year, month - 1, day));
}

/** Same wall-clock time, a number of calendar days later (or earlier) in the store time zone. */
export function addDaysInTz(date: DateInput, days: number): Date {
  const instant = new Date(date);
  const p = zonedParts(instant);
  const wallClock = Date.UTC(p.year, p.month - 1, p.day + days, p.hour, p.minute, p.second);
  return new Date(fromZonedTime(wallClock).getTime() + instant.getUTCMilliseconds());
}

/** Midnight (store time) at the start of a "YYYY-MM-DD" day. */
export const parseDay = (day: string) => startOfDayInTz(new Date(`${day}T12:00:00Z`));

/** The "YYYY-MM-DD" day of an instant in the store time zone. */
export const toDay = (date: DateInput) => formatLocalDateTime(date).slice(0, 10);

/** Indian financial year (April–March) of a date, e.g. "26-27". */
export function financialYear(date: DateInput): string {
  const { year, month } = zonedParts(new Date(date));
  const start = month >= 4 ? year : year - 1;
  const twoDigits = (y: number) => String(y % 100).padStart(2, '0');
  return `${twoDigits(start)}-${twoDigits(start + 1)}`;
}
