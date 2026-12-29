/** Session helpers for pages, layouts and actions. Usage: const user = await requireUser() */
import 'server-only';
import { headers } from 'next/headers';
import { forbidden, redirect } from 'next/navigation';
import { connection } from 'next/server';
import { cache } from 'react';
import type { Role } from '@/core/types';
import { auth } from '@/lib/auth';
import { signInPath } from './next-path';
import { hasRole } from './roles';

export type Session = typeof auth.$Infer.Session;
export type SessionUser = Session['user'];

/** The current session or null, looked up once per request. */
export const getSession = cache(async (): Promise<Session | null> => {
  // connection() keeps the database lookup out of prerenders and runtime prefetches.
  await connection();
  return auth.api.getSession({ headers: await headers() });
});

/** The signed-in user; otherwise redirect to sign-in and come back afterwards. */
export async function requireUser(nextPath?: string): Promise<SessionUser> {
  const session = await getSession();
  if (session) return session.user;
  // proxy.ts records the requested path, so layouts don't need to pass it.
  redirect(signInPath(nextPath ?? (await headers()).get('x-pathname')));
}

/** The signed-in user with one of the roles; otherwise the 403 page. */
export async function requireRole(roles: Role[], nextPath?: string): Promise<SessionUser> {
  const user = await requireUser(nextPath);
  if (!hasRole(user, roles)) forbidden();
  return user;
}

/**
 * Staff or admin. Call it in every admin page's data component: layouts are not re-run on
 * client navigation.
 */
export const requireStaff = () => requireRole(['staff', 'admin']);
