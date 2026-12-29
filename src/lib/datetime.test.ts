import { describe, expect, it } from 'vitest';
import {
  addDaysInTz,
  financialYear,
  formatDate,
  formatDateTime,
  formatRelative,
  startOfDayInTz,
} from './datetime';

const normalise = (s: string) => s.replace(/\s/g, ' ');

describe('datetime (IST)', () => {
  it('shows IST even though the server runs in UTC', () => {
    expect(new Date().getTimezoneOffset()).toBe(0);
    expect(formatDate('2026-12-28T20:00:00Z')).toBe('29 Dec 2026');
    expect(normalise(formatDateTime('2026-12-29T11:00:00Z'))).toBe('29 Dec 2026, 4:30 pm');
  });

  it('formats relative time', () => {
    const now = '2026-12-29T12:00:00Z';
    expect(formatRelative('2026-12-29T10:00:00Z', now)).toBe('2 hours ago');
    expect(formatRelative('2026-12-30T12:00:00Z', now)).toBe('tomorrow');
  });

  it('finds IST day boundaries', () => {
    expect(startOfDayInTz('2026-12-29T19:00:00Z').toISOString()).toBe('2026-12-29T18:30:00.000Z');
    expect(addDaysInTz('2026-12-31T10:00:00.250Z', 1).toISOString()).toBe(
      '2027-01-01T10:00:00.250Z',
    );
  });

  it('starts the financial year on 1 April IST', () => {
    expect(financialYear('2026-03-31T19:00:00Z')).toBe('26-27');
    expect(financialYear('2026-03-31T18:00:00Z')).toBe('25-26');
    expect(financialYear('2099-05-01T00:00:00Z')).toBe('99-00');
  });
});
