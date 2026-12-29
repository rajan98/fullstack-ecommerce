import { describe, expect, it, vi } from 'vitest';
import { isCronRequest } from './cron';

const env = vi.hoisted(() => ({ CRON_SECRET: 'cron-secret' as string | undefined }));
vi.mock('@/config/env', () => ({ env }));

const request = (authorization?: string) =>
  new Request('https://shop.test/api/cron/cleanup', {
    headers: authorization ? { authorization } : {},
  });

describe('isCronRequest', () => {
  it('needs the exact bearer secret, and refuses everything without one', () => {
    expect(isCronRequest(request('Bearer cron-secret'))).toBe(true);
    expect(isCronRequest(request('Bearer cron-secre'))).toBe(false);
    expect(isCronRequest(request())).toBe(false);
    env.CRON_SECRET = undefined;
    expect(isCronRequest(request('Bearer undefined'))).toBe(false);
  });
});
