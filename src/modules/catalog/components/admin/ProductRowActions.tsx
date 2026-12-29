'use client';

/** Row menu (edit, duplicate, archive, delete) and the bulk archive button. */
import { Archive, Copy, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { useSelection } from '@/components/shared/admin/selection';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { archiveProductsAction, deleteProductAction, duplicateProductAction } from '../../actions';

type Props = { id: string; name: string; archived: boolean };

export function ProductRowActions({ id, name, archived }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function duplicate() {
    startTransition(async () => {
      const result = await duplicateProductAction({ id });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success('Copied as a draft');
      router.push(`/admin/products/${result.data.id}`);
    });
  }

  return (
    <div className="flex justify-end gap-1">
      <Button asChild variant="ghost" size="icon-sm">
        <Link href={`/admin/products/${id}`} aria-label={`Edit ${name}`}>
          <Pencil />
        </Link>
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Duplicate ${name}`}
        disabled={pending}
        onClick={duplicate}
      >
        <Copy />
      </Button>
      {!archived && (
        <ConfirmDialog
          title={`Archive "${name}"?`}
          description="It is hidden from the store but kept for order history."
          confirmLabel="Archive"
          trigger={
            <Button variant="ghost" size="icon-sm" aria-label={`Archive ${name}`}>
              <Archive />
            </Button>
          }
          onConfirm={async () => {
            const result = await archiveProductsAction({ ids: [id] });
            if (result.ok) toast.success('Product archived');
            else toast.error(result.error);
            return result.ok;
          }}
        />
      )}
      <ConfirmDialog
        title={`Delete "${name}"?`}
        description="Products that were ever sold can only be archived."
        trigger={
          <Button variant="ghost" size="icon-sm" aria-label={`Delete ${name}`}>
            <Trash2 />
          </Button>
        }
        onConfirm={async () => {
          const result = await deleteProductAction({ id });
          if (result.ok) toast.success('Product deleted');
          else toast.error(result.error);
          return result.ok;
        }}
      />
    </div>
  );
}

export function ArchiveSelectedButton() {
  const { selected, clear } = useSelection();
  return (
    <ConfirmDialog
      title={`Archive ${selected.length} products?`}
      description="They are hidden from the store but kept for order history."
      confirmLabel="Archive"
      trigger={
        <Button variant="outline" size="sm">
          <Archive /> Archive
        </Button>
      }
      onConfirm={async () => {
        const result = await archiveProductsAction({ ids: selected });
        if (!result.ok) {
          toast.error(result.error);
          return false;
        }
        toast.success('Products archived');
        clear();
      }}
    />
  );
}
