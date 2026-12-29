/** The code a buyer applied, kept in an httpOnly cookie until the order is placed. */
import 'server-only';
import { cookies } from 'next/headers';
import { config } from '@/config';

const COOKIE = 'checkout_coupon';

export const readCouponCookie = async () => (await cookies()).get(COOKIE)?.value;

export async function saveCouponCookie(code: string) {
  (await cookies()).set(COOKIE, code, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.site.url.startsWith('https://'),
    path: '/',
    maxAge: 7 * 24 * 3600,
  });
}

export async function clearCouponCookie() {
  (await cookies()).delete(COOKIE);
}
