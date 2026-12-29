import { describe, expect, it, vi } from 'vitest';
import { canViewOrder, decodeOrderAccess, encodeOrderAccess } from './access';

vi.mock('@/config/env', () => ({ env: { BETTER_AUTH_SECRET: 'secret' } }));
vi.mock('./service', () => ({}));

const browser = vi.hoisted(() => ({ cookie: undefined as string | undefined }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => (browser.cookie ? { value: browser.cookie } : undefined) }),
}));
vi.mock('@/modules/auth/session', () => ({ getSession: async () => ({ user: { id: 'me' } }) }));

describe('order access', () => {
  it('rejects a cookie not signed with our secret', () => {
    const cookie = encodeOrderAccess(['a', 'b'], 'secret');
    expect(decodeOrderAccess(cookie, 'secret')).toEqual(['a', 'b']);
    expect(decodeOrderAccess(cookie, 'other')).toEqual([]);
    expect(decodeOrderAccess(cookie.replace('a.', 'c.'), 'secret')).toEqual([]);
  });

  it('shows an order only to its owner or the browser that placed it', async () => {
    expect(await canViewOrder({ id: 'o1', userId: 'me' })).toBe(true);
    expect(await canViewOrder({ id: 'o1', userId: 'someone-else' })).toBe(false);
    expect(await canViewOrder({ id: 'o1', userId: null })).toBe(false);
    browser.cookie = encodeOrderAccess(['o1'], 'secret');
    expect(await canViewOrder({ id: 'o1', userId: null })).toBe(true);
  });
});
