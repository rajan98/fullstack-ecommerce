import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AppError } from '@/core/errors';
import { withConfig } from '../../tests/helpers/config';
import { defineAction } from './action';

const session = vi.hoisted(() => ({
  current: null as null | { user: { id?: string; role: string } },
}));
vi.mock('@/modules/auth/session', () => ({ getSession: async () => session.current }));
const audit = vi.hoisted(() => vi.fn());
vi.mock('@/modules/admin/audit', () => ({ audit }));

const schema = z.object({ name: z.string().min(1, 'Required') });
const handler = vi.fn(async ({ name }: { name: string }) => name);

describe('defineAction', () => {
  beforeEach(() => {
    session.current = null;
    handler.mockClear();
  });

  it('requires a signed-in user unless the action is public', async () => {
    const secured = defineAction({ schema }, handler);
    expect(await secured({ name: 'a' })).toEqual({
      ok: false,
      error: 'Please sign in to continue',
    });
    expect(handler).not.toHaveBeenCalled();

    const open = defineAction({ schema, auth: 'public' }, handler);
    expect(await open({ name: 'a' })).toEqual({ ok: true, data: 'a' });
  });

  it('checks roles', async () => {
    session.current = { user: { role: 'customer' } };
    const adminOnly = defineAction({ schema, auth: ['admin'], audit: false }, handler);
    expect((await adminOnly({ name: 'a' })).ok).toBe(false);
    session.current = { user: { role: 'admin' } };
    expect((await adminOnly({ name: 'a' })).ok).toBe(true);
  });

  it('audits role actions after success, and failures only when they can be partial', async () => {
    session.current = { user: { id: 'admin-1', role: 'admin' } };
    const spec = { action: 'thing.update', entityType: 'thing' };
    const ok = defineAction({ schema, auth: ['admin'], audit: spec }, async () => ({ id: 't1' }));
    await ok({ name: 'a' });
    expect(audit).toHaveBeenLastCalledWith('admin-1', spec, { name: 'a' }, { id: 't1' });

    const fail = async () => {
      throw new AppError('X', 'Nope');
    };
    audit.mockClear();
    await defineAction({ schema, auth: ['admin'], audit: spec }, fail)({ name: 'a' });
    expect(audit).not.toHaveBeenCalled();
    const partial = { ...spec, partial: true };
    const result = await defineAction(
      { schema, auth: ['admin'], audit: partial },
      fail,
    )({ name: 'a' });
    expect(result).toEqual({ ok: false, error: 'Nope' });
    expect(audit).toHaveBeenCalledWith(
      'admin-1',
      partial,
      { name: 'a', failed: 'AppError: Nope' },
      undefined,
    );
  });

  it('returns field errors for invalid input', async () => {
    session.current = { user: { role: 'customer' } };
    const result = await defineAction({ schema }, handler)({ name: '' });
    expect(result).toMatchObject({ ok: false, fieldErrors: { name: ['Required'] } });
  });

  it('shows AppError messages but hides unexpected ones', async () => {
    session.current = { user: { role: 'customer' } };
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failing = (error: Error) =>
      defineAction({ schema }, async () => {
        throw error;
      })({ name: 'a' });

    expect(await failing(new AppError('X', 'Out of stock'))).toEqual({
      ok: false,
      error: 'Out of stock',
    });
    expect(await failing(new Error('db password wrong'))).toEqual({
      ok: false,
      error: 'Something went wrong. Please try again.',
    });
    log.mockRestore();
  });

  it('rejects actions of disabled features before anything else', async () => {
    const { defineAction: define } = await withConfig(
      { features: { reviews: false } },
      () => import('./action'),
    );
    const result = await define({ schema, feature: 'reviews' }, handler)({ name: 'a' });
    expect(result).toEqual({ ok: false, error: 'This feature is not available' });
  });
});
