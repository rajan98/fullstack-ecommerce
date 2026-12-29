/** The guest cart cookie. No imports, so the auth server can use it too. */
export const CART_COOKIE = 'cart_id';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The cart id in a cookie value, ignoring anything that isn't one. */
export const parseCartId = (value: string | null | undefined): string | null =>
  value && UUID.test(value) ? value : null;

export const cartCookieOptions = (secure: boolean) => ({
  httpOnly: true,
  secure,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 30 * 24 * 60 * 60,
});
