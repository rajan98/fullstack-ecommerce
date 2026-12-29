import { describe, expect, it } from 'vitest';
import { safeNextPath, signInPath } from './next-path';

describe('safeNextPath', () => {
  it('keeps paths on this site', () => {
    expect(safeNextPath('/account/addresses?new=1')).toBe('/account/addresses?new=1');
  });

  it.each([
    'https://evil.com',
    '//evil.com',
    '/\\evil.com',
    '/\t/evil.com',
    '/.//evil.com',
    '/..//evil.com',
    '/%2e//evil.com',
    '/a/..//evil.com',
    '/.\\/evil.com',
    'javascript:alert(1)',
    'account',
    '',
    undefined,
    ['/account'],
  ])('rejects %j', (input) => {
    expect(safeNextPath(input)).toBe('/account');
  });

  it('builds sign-in URLs', () => {
    expect(signInPath('/account/security')).toBe('/sign-in?next=%2Faccount%2Fsecurity');
    expect(signInPath(null)).toBe('/sign-in');
    expect(signInPath('//evil.com')).toBe('/sign-in?next=%2Faccount');
  });
});
