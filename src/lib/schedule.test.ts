import { describe, expect, it } from 'vitest';
import { isLive, toDays, toSchedule } from './schedule';

describe('schedules', () => {
  it('covers both days in IST', () => {
    const schedule = toSchedule({ startsOn: '2026-12-01', endsOn: '2026-12-31' });
    expect(schedule.startsAt!.toISOString()).toBe('2026-11-30T18:30:00.000Z');
    expect(schedule.endsAt!.toISOString()).toBe('2026-12-31T18:30:00.000Z');
    expect(toDays(schedule)).toEqual({ startsOn: '2026-12-01', endsOn: '2026-12-31' });
    expect(isLive(schedule, new Date('2026-12-31T23:59:00+05:30'))).toBe(true);
    expect(isLive(schedule, new Date('2027-01-01T00:00:00+05:30'))).toBe(false);
    expect(isLive(schedule, new Date('2026-11-30T23:59:00+05:30'))).toBe(false);
    expect(isLive(toSchedule({ startsOn: '', endsOn: '' }))).toBe(true);
  });
});
