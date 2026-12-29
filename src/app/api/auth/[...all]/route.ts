/** Better Auth endpoints (/api/auth/*). */
import { toNextJsHandler } from 'better-auth/next-js';
import { env } from '@/config/env';
import { auth } from '@/lib/auth';
import { withClientIp } from '@/lib/client-ip';

const handlers = toNextJsHandler(auth);

// Better Auth's rate limits and sessions need the same trusted client IP as ours.
const withIp = (handler: (request: Request) => Promise<Response>) => (request: Request) =>
  handler(withClientIp(request, Number(env.TRUSTED_PROXY_HOPS) || 1));

export const GET = withIp(handlers.GET);
export const POST = withIp(handlers.POST);
