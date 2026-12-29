import { describe, expect, it } from 'vitest';
import { returnDeadline } from './window';

describe('returnDeadline', () => {
  it('closes at IST midnight after the last day, whatever the delivery time', () => {
    // 29 Dec 2026 23:30 IST is still 29 Dec, so day D+7 is 5 Jan.
    const late = returnDeadline(new Date('2026-12-29T18:00:00Z'), 7);
    expect(late.toISOString()).toBe('2027-01-05T18:30:00.000Z');
    // 30 Dec 00:30 IST (29 Dec in UTC) counts as 30 Dec.
    const early = returnDeadline(new Date('2026-12-29T19:00:00Z'), 7);
    expect(early.toISOString()).toBe('2027-01-06T18:30:00.000Z');
  });
});
