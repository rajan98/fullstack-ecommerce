import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sendContactMessageAction } from './actions';

const send = vi.hoisted(() => vi.fn(async () => true));
vi.mock('@/modules/notifications/send', () => ({ sendContactMessage: send }));
vi.mock('@/modules/auth/session', () => ({ getSession: async () => null }));
vi.mock('@/lib/rate-limit', () => ({ limitRequest: async () => 0, tooManyMessage: () => '' }));
vi.mock('./service', () => ({}));

const message = {
  name: 'Asha',
  email: 'asha@example.com',
  subject: 'Size help',
  message: 'Which size should I order?',
};

describe('contact form', () => {
  beforeEach(() => send.mockClear());

  it('sends the message', async () => {
    expect(await sendContactMessageAction(message)).toMatchObject({ ok: true });
    expect(send).toHaveBeenCalledWith(message);
  });

  it('silently drops messages that fill the honeypot', async () => {
    const result = await sendContactMessageAction({ ...message, website: 'http://spam.test' });
    expect(result).toMatchObject({ ok: true });
    expect(send).not.toHaveBeenCalled();
  });
});
