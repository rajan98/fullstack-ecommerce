/** Header search suggestions. */
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { suggestProducts } from '@/modules/catalog/storefront';

const querySchema = z.string().trim().min(1).max(100);

export async function GET(request: NextRequest) {
  const q = querySchema.safeParse(request.nextUrl.searchParams.get('q') ?? '');
  if (!q.success) {
    return Response.json({ error: 'Search text must be 1–100 characters' }, { status: 400 });
  }
  return Response.json({ suggestions: await suggestProducts(q.data) });
}
