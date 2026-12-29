/** Staff: open one PDF with the labels of ?ids=<shipment id>,… */
import type { NextRequest } from 'next/server';
import { AppError } from '@/core/errors';
import { logger } from '@/lib/logger';
import { hasRole } from '@/modules/auth/roles';
import { getSession } from '@/modules/auth/session';
import { shipmentIdsSchema } from '@/modules/shipping/schemas';
import { getLabelUrl } from '@/modules/shipping/shipments';

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return new Response('Please sign in', { status: 401 });
  if (!hasRole(session.user, ['staff', 'admin'])) {
    return new Response('Not allowed', { status: 403 });
  }
  const input = shipmentIdsSchema.safeParse({
    shipmentIds: request.nextUrl.searchParams.get('ids')?.split(',') ?? [],
  });
  if (!input.success) return new Response('Select shipments', { status: 400 });
  try {
    return Response.redirect(await getLabelUrl(input.data.shipmentIds), 302);
  } catch (error) {
    if (error instanceof AppError) return new Response(error.message, { status: error.status });
    logger.error('Label download failed', { error });
    return new Response('Could not create the label', { status: 500 });
  }
}
