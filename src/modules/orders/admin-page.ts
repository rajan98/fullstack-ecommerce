/** Load an order for an admin page: 404 for unknown ids, staff only. */
import 'server-only';
import { notFound } from 'next/navigation';
import { orNotFound } from '@/lib/db-helpers';
import { uuidSchema } from '@/lib/validation';
import { requireStaff } from '@/modules/auth/session';
import { getOrder } from './service';

export async function loadAdminOrder(params: Promise<{ id: string }>) {
  const user = await requireStaff();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  return { user, order: await getOrder(id).catch(orNotFound) };
}
