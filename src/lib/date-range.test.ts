import { describe, expect, it } from 'vitest';
import { bucketKeys, bucketOf, parseDateRange, previousRange } from './date-range';

// 23:30 IST on 29 Dec is 18:00 UTC.
const now = new Date('2026-12-29T23:30:00+05:30');

describe('date ranges', () => {
  it('counts whole IST days', () => {
    const today = parseDateRange({ range: 'today' }, now);
    expect(today).toMatchObject({ fromDay: '2026-12-29', toDay: '2026-12-29' });
    expect(today.from.toISOString()).toBe('2026-12-28T18:30:00.000Z');
    expect(today.to.toISOString()).toBe('2026-12-29T18:30:00.000Z');
    expect(parseDateRange({ range: '7d' }, now).fromDay).toBe('2026-12-23');
    expect(parseDateRange({ range: 'fy' }, now).fromDay).toBe('2026-04-01');
  });

  it('falls back to 30 days for bad custom ranges', () => {
    const custom = { range: 'custom', from: '2026-12-10', to: '2026-12-01' };
    expect(parseDateRange(custom, now)).toMatchObject({ preset: '30d', fromDay: '2026-11-30' });
  });

  it('compares with the days just before', () => {
    const week = parseDateRange({ range: '7d' }, now);
    expect(previousRange(week)).toEqual({
      from: parseDateRange({ range: 'custom', from: '2026-12-16' }, now).from,
      to: week.from,
    });
  });

  it('buckets by day, week (from Monday) or month', () => {
    expect(bucketOf(parseDateRange({ range: '30d' }, now))).toBe('day');
    const quarter = parseDateRange({ range: '90d' }, now);
    expect(bucketOf(quarter)).toBe('week');
    expect(bucketKeys(quarter, 'week')[0]).toBe('2026-09-28');
    expect(bucketKeys(parseDateRange({ range: 'fy' }, now), 'month')).toHaveLength(9);
  });
});
