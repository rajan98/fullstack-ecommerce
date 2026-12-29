/** Guard for the /api/cron/* routes: "Authorization: Bearer <CRON_SECRET>" (sent by Vercel). */
import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { env } from '@/config/env';

export function isCronRequest(request: Request): boolean {
  const secret = env.CRON_SECRET;
  if (!secret) return false;
  const received = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return received.length === expected.length && timingSafeEqual(received, expected);
}
