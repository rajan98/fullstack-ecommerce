/** Liveness/readiness probe: booleans only, never configuration or secrets. */
import { connection } from 'next/server';
import { checkDatabase, checkEmail, checkStorage } from '@/modules/admin/health';

export async function GET() {
  await connection(); // never prerender: this must run on every request
  const [database, storage, email] = await Promise.all([
    checkDatabase(),
    checkStorage(),
    checkEmail(),
  ]);
  const ok = database && storage && email;

  return Response.json(
    { status: ok ? 'ok' : 'degraded', db: database, storage, email },
    { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
