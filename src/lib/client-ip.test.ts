import { describe, expect, it } from 'vitest';
import { CLIENT_IP_HEADER, clientIp, withClientIp } from './client-ip';

const headers = (value?: string) => new Headers(value ? { 'x-forwarded-for': value } : {});

describe('clientIp', () => {
  it('ignores entries the client can forge', () => {
    expect(clientIp(headers('203.0.113.7'))).toBe('203.0.113.7');
    expect(clientIp(headers('1.1.1.1, 203.0.113.7'))).toBe('203.0.113.7');
    expect(clientIp(headers('1.1.1.1, 203.0.113.7, 10.0.0.1'), 2)).toBe('203.0.113.7');
    expect(clientIp(headers())).toBeNull();
  });

  it('passes only our value on to Better Auth', () => {
    const request = new Request('http://localhost/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'x-forwarded-for': '1.1.1.1, 203.0.113.7', [CLIENT_IP_HEADER]: '6.6.6.6' },
      body: '{}',
    });
    expect(withClientIp(request).headers.get(CLIENT_IP_HEADER)).toBe('203.0.113.7');
    const direct = new Request(request.url, { headers: { [CLIENT_IP_HEADER]: '6.6.6.6' } });
    expect(withClientIp(direct).headers.has(CLIENT_IP_HEADER)).toBe(false);
  });
});
