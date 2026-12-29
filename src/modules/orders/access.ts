/**
 * Who may see an order: its account owner, or the browser that placed it (signed cookie, so guests
 * can view their confirmation).
 */
import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { config } from '@/config';
import { env } from '@/config/env';
import { NotFoundError } from '@/core/errors';
import { getSession } from '@/modules/auth/session';
import { findOrderByNumber } from './service';

export const ORDER_COOKIE = 'order_access';
const MAX_ORDERS = 10;
const MAX_AGE = 60 * 60 * 24 * 30;

const sign = (value: string, secret: string) =>
  createHmac('sha256', secret).update(value).digest('base64url');

export function encodeOrderAccess(orderIds: string[], secret: string): string {
  const value = orderIds.join('.');
  return `${value}~${sign(value, secret)}`;
}

/** The order ids in the cookie, or none when it was tampered with. */
export function decodeOrderAccess(cookie: string | undefined, secret: string): string[] {
  const [value, signature] = cookie?.split('~') ?? [];
  if (!value || !signature) return [];
  const expected = Buffer.from(sign(value, secret));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return [];
  return value.split('.');
}

async function cookieOrderIds() {
  return decodeOrderAccess((await cookies()).get(ORDER_COOKIE)?.value, env.BETTER_AUTH_SECRET);
}

/** Server actions only. */
export async function rememberOrder(orderId: string) {
  const ids = [orderId, ...(await cookieOrderIds()).filter((id) => id !== orderId)];
  (await cookies()).set(
    ORDER_COOKIE,
    encodeOrderAccess(ids.slice(0, MAX_ORDERS), env.BETTER_AUTH_SECRET),
    {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.site.url.startsWith('https://'),
      path: '/',
      maxAge: MAX_AGE,
    },
  );
}

export async function canViewOrder(order: { id: string; userId: string | null }) {
  const session = await getSession();
  if (order.userId && session?.user.id === order.userId) return true;
  return (await cookieOrderIds()).includes(order.id);
}

/** The order for buyer actions; "not found" for anyone who may not see it. */
export async function requireViewableOrder(orderNumber: string) {
  const order = await findOrderByNumber(orderNumber);
  if (!order || !(await canViewOrder(order))) throw new NotFoundError('Order not found');
  return order;
}
