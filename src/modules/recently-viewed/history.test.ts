import { describe, expect, it } from 'vitest';
import { addRecent, MAX_RECENT, parseRecent } from './history';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('recently viewed history', () => {
  it('keeps the newest first without repeats, up to the limit', () => {
    let ids: string[] = [];
    for (let n = 0; n <= MAX_RECENT; n++) ids = addRecent(ids, id(n));
    ids = addRecent(ids, id(5));
    expect(ids).toHaveLength(MAX_RECENT);
    expect(ids.slice(0, 2)).toEqual([id(5), id(MAX_RECENT)]);
    expect(ids.filter((x) => x === id(5))).toHaveLength(1);
  });

  it('ignores anything tampered with in storage', () => {
    expect(parseRecent('not json')).toEqual([]);
    expect(parseRecent('{}')).toEqual([]);
    expect(parseRecent(JSON.stringify([id(1), 'x', 5]))).toEqual([id(1)]);
  });
});
