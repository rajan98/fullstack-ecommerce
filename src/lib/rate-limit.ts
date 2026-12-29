/**
 * Fixed-window rate limits counted in Postgres, so every server instance shares them.
 * Usage: defineAction({ …, rateLimit: 'contact' }) or, in a route handler,
 * const wait = await limitRequest('search', request.headers); if (wait) return tooManyRequests(wait);
 */
import 'server-only';
import { sql } from 'drizzle-orm';
import { headers as requestHeaders } from 'next/headers';
import { env } from '@/config/env';
import { db } from '@/db/client';
import { rateLimits } from '@/db/schema';
import { clientIp } from './client-ip';

const HOUR = 3600;

export const RATE_LIMITS = {
  contact: { limit: 5, windowSec: HOUR },
  newsletter: { limit: 5, windowSec: HOUR },
  review: { limit: 10, windowSec: HOUR },
  backInStock: { limit: 10, windowSec: HOUR },
  returnRequest: { limit: 5, windowSec: HOUR },
  placeOrder: { limit: 10, windowSec: 600 },
  orderLookup: { limit: 10, windowSec: 900 },
  pincode: { limit: 30, windowSec: 60 },
  search: { limit: 60, windowSec: 60 },
} as const;

export type RateLimitName = keyof typeof RATE_LIMITS;

/** Count one request; returns the seconds to wait when over the limit, else 0. */
export async function rateLimit(key: string, limit: number, windowSec: number): Promise<number> {
  const expired = sql`${rateLimits.windowStart} <= now() - make_interval(secs => ${windowSec})`;
  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1 })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${expired} then 1 else ${rateLimits.count} + 1 end`,
        windowStart: sql`case when ${expired} then now() else ${rateLimits.windowStart} end`,
      },
    })
    .returning({
      count: rateLimits.count,
      wait: sql<number>`ceil(extract(epoch from (${rateLimits.windowStart} + make_interval(secs => ${windowSec}) - now())))::int`,
    });
  return row!.count > limit ? Math.max(row!.wait, 1) : 0;
}

/** Apply a named limit to a signed-in user or, for guests, their IP address. */
export async function limitRequest(
  name: RateLimitName,
  headers?: Headers,
  userId?: string,
): Promise<number> {
  const { limit, windowSec } = RATE_LIMITS[name];
  const who =
    userId ??
    clientIp(headers ?? (await requestHeaders()), Number(env.TRUSTED_PROXY_HOPS) || 1) ??
    'unknown';
  return rateLimit(`${name}:${who}`, limit, windowSec);
}

export const tooManyMessage = (waitSec: number) => {
  const minutes = Math.ceil(waitSec / 60);
  return `Too many attempts. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`;
};

/** 429 for route handlers. */
export const tooManyRequests = (waitSec: number) =>
  Response.json(
    { error: tooManyMessage(waitSec) },
    { status: 429, headers: { 'Retry-After': String(waitSec) } },
  );
