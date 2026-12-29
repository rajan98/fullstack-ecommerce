import { describe, expect, it } from 'vitest';
import { parseListParams } from './list-params';

const options = { sorts: ['createdAt', 'name'] } as const;

describe('parseListParams', () => {
  it('uses the first sort and descending order by default', () => {
    expect(parseListParams({}, options)).toEqual({
      q: '',
      page: 1,
      pageSize: 20,
      sort: 'createdAt',
      dir: 'desc',
    });
  });

  it('reads the first value of repeated params and ignores bad input', () => {
    const params = parseListParams(
      { q: [' tee ', 'x'], page: '-3', sort: 'password', dir: 'asc', pageSize: '9999' },
      options,
    );
    expect(params).toEqual({ q: 'tee', page: 1, pageSize: 20, sort: 'createdAt', dir: 'asc' });
  });
});
