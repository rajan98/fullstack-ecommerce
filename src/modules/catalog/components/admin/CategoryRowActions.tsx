'use client';

/** Move up/down, edit and delete buttons for one row of the category tree. */
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { deleteCategoryAction, reorderCategoriesAction } from '../../actions';

type Props = { id: string; name: string; siblings: string[] };

export function CategoryRowActions({ id, name, siblings }: Props) {
  const [pending, startTransition] = useTransition();
  const index = siblings.indexOf(id);

  function move(offset: number) {
    const ids = [...siblings];
    ids.splice(index + offset, 0, ...ids.splice(index, 1));
    startTransition(async () => {
      const result = await reorderCategoriesAction({ ids });
      if (!result.ok) toast.error(result.error);
    });
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Move ${name} up`}
        disabled={pending || index === 0}
        onClick={() => move(-1)}
      >
        <ArrowUp />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Move ${name} down`}
        disabled={pending || index === siblings.length - 1}
        onClick={() => move(1)}
      >
        <ArrowDown />
      </Button>
      <Button asChild variant="ghost" size="icon-sm">
        <Link href={`/admin/categories/${id}`} aria-label={`Edit ${name}`}>
          <Pencil />
        </Link>
      </Button>
      <ConfirmDialog
        title={`Delete "${name}"?`}
        description="Only categories without products or subcategories can be deleted."
        trigger={
          <Button variant="ghost" size="icon-sm" aria-label={`Delete ${name}`}>
            <Trash2 />
          </Button>
        }
        onConfirm={async () => {
          const result = await deleteCategoryAction({ id });
          if (result.ok) toast.success('Category deleted');
          else toast.error(result.error);
          return result.ok;
        }}
      />
    </div>
  );
}
