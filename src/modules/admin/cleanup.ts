/** Daily housekeeping: abandoned guest carts, old rate limit counters, expired tokens. */
import 'server-only';
import { and, isNull, lt } from 'drizzle-orm';
import { db } from '@/db/client';
import { carts, rateLimits, verification } from '@/db/schema';

const DAY_MS = 86_400_000;
const GUEST_CART_DAYS = 30;

export async function cleanUp(now = new Date()) {
  const before = (days: number) => new Date(now.getTime() - days * DAY_MS);
  const [staleCarts, counters, tokens] = await Promise.all([
    db
      .delete(carts)
      .where(and(isNull(carts.userId), lt(carts.updatedAt, before(GUEST_CART_DAYS))))
      .returning({ id: carts.id }),
    db
      .delete(rateLimits)
      .where(lt(rateLimits.windowStart, before(1)))
      .returning({ key: rateLimits.key }),
    db
      .delete(verification)
      .where(lt(verification.expiresAt, now))
      .returning({ id: verification.id }),
  ]);
  return { carts: staleCarts.length, rateLimits: counters.length, tokens: tokens.length };
}
