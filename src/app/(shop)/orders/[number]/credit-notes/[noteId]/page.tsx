import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { CreditNoteDocument } from '@/components/shared/documents/CreditNoteDocument';
import { Skeleton } from '@/components/ui/skeleton';
import { uuidSchema } from '@/lib/validation';
import { loadBuyerOrder } from '@/modules/orders/buyer-page';
import { getCreditNote } from '@/modules/orders/queries';

export const metadata: Metadata = { title: 'Credit note', robots: { index: false } };

type Props = Pick<PageProps<'/orders/[number]/credit-notes/[noteId]'>, 'params'>;

async function CreditNote({ params }: Props) {
  const order = await loadBuyerOrder(params);
  const { noteId } = await params;
  const note = uuidSchema.safeParse(noteId).success ? await getCreditNote(order.id, noteId) : null;
  if (!note) notFound();
  return <CreditNoteDocument order={order} note={note} />;
}

export default function CreditNotePage({ params }: Props) {
  return (
    <div className="py-6">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <CreditNote params={params} />
      </Suspense>
    </div>
  );
}
