/** Who owns the current request's cart: the signed-in user, or the guest cookie. */
import 'server-only';
import { cookies } from 'next/headers';
import { config } from '@/config';
import { getSession } from '@/modules/auth/session';
import { CART_COOKIE, cartCookieOptions, parseCartId } from './cookie';
import { ensureCart, findCart, getCartView, type CartOwner } from './service';

async function currentOwner(): Promise<CartOwner> {
  const session = await getSession();
  if (session) return { userId: session.user.id, guestId: null };
  return { userId: null, guestId: parseCartId((await cookies()).get(CART_COOKIE)?.value) };
}

/**
 * The current cart id. `create` makes one (and sets the guest cookie), so only server actions
 * may use it: cookies can't be written while rendering.
 */
export async function getCurrentCartId({ create }: { create: true }): Promise<string>;
export async function getCurrentCartId(options?: { create?: false }): Promise<string | null>;
export async function getCurrentCartId({ create = false } = {}): Promise<string | null> {
  const owner = await currentOwner();
  if (!create) return findCart(owner);
  const id = await ensureCart(owner);
  if (!owner.userId) {
    const secure = config.site.url.startsWith('https://');
    (await cookies()).set(CART_COOKIE, id, cartCookieOptions(secure));
  }
  return id;
}

export async function getCurrentCartView() {
  return getCartView(await getCurrentCartId());
}
