/** Serves files of the local storage adapter in development. */
import { connection } from 'next/server';
import { getLocalStorage } from '@/adapters/storage';

export async function GET(request: Request, { params }: RouteContext<'/api/files/[...key]'>) {
  await connection();
  const storage = process.env.NODE_ENV === 'production' ? null : getLocalStorage();
  if (!storage) return new Response(null, { status: 404 });
  const { key } = await params;
  return storage.serve(key.join('/'), new URL(request.url).searchParams);
}
