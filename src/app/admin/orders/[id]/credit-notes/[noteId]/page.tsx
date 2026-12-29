import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { CreditNoteDocument } from '@/components/shared/documents/CreditNoteDocument';
import { uuidSchema } from '@/lib/validation';
import { loadAdminOrder } from '@/modules/orders/admin-page';
import { getCreditNote } from '@/modules/orders/queries';

export const metadata: Metadata = { title: 'Credit note' };

type Props = Pick<PageProps<'/admin/orders/[id]/credit-notes/[noteId]'>, 'params'>;

async function CreditNote({ params }: Props) {
  const { order } = await loadAdminOrder(params);
  const { noteId } = await params;
  const note = uuidSchema.safeParse(noteId).success ? await getCreditNote(order.id, noteId) : null;
  if (!note) notFound();
  return <CreditNoteDocument order={order} note={note} />;
}

export default function CreditNotePage({ params }: Props) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <CreditNote params={params} />
    </Suspense>
  );
}
