'use server';

/** Customer admin actions (admin only). */
import { refresh } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';
import { defineAction } from '@/lib/action';
import { auth } from '@/lib/auth';
import * as service from './admin-service';

const userId = z.string().min(1).max(100);

const audit = (action: string) => ({ action, entityType: 'user' });

export const changeRoleAction = defineAction(
  {
    schema: z.object({ userId, role: z.enum(['customer', 'staff', 'admin']) }),
    auth: ['admin'],
    audit: audit('user.role'),
  },
  async (input, { user }) => {
    await service.changeRole(user!.id, input.userId, input.role);
    refresh();
  },
);

/** Banning signs the user out everywhere. Better Auth refuses to ban yourself. */
export const banUserAction = defineAction(
  {
    schema: z.object({ userId, reason: z.string().trim().min(1, 'Give a reason').max(200) }),
    auth: ['admin'],
    audit: audit('user.ban'),
  },
  async (input) => {
    await auth.api.banUser({
      body: { userId: input.userId, banReason: input.reason },
      headers: await headers(),
    });
    refresh();
  },
);

export const unbanUserAction = defineAction(
  { schema: z.object({ userId }), auth: ['admin'], audit: audit('user.unban') },
  async (input) => {
    await auth.api.unbanUser({ body: input, headers: await headers() });
    refresh();
  },
);
