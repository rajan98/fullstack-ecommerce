'use client';

/** Banners in home page order; drag or use the arrows to reorder. */
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useOptimistic, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { StatusBadge, type StatusTone } from '@/components/shared/admin/StatusBadge';
import { Button } from '@/components/ui/button';
import { safely } from '@/lib/safely';
import { cn } from '@/lib/utils';
import { reorderBannersAction } from '../../actions';

export type BannerRow = {
  id: string;
  title: string;
  imageUrl: string;
  status: { label: string; tone: StatusTone };
  schedule: string;
};

export function BannerSortList({ banners }: { banners: BannerRow[] }) {
  const [items, setItems] = useOptimistic(banners);
  const [dragged, setDragged] = useState<number | null>(null);
  const [, startTransition] = useTransition();

  function move(from: number, to: number) {
    if (to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    next.splice(to, 0, ...next.splice(from, 1));
    startTransition(async () => {
      setItems(next);
      const result = await safely(reorderBannersAction({ ids: next.map((b) => b.id) }));
      if (!result.ok) toast.error(result.error);
    });
  }

  return (
    <ol className="space-y-2">
      {items.map((banner, i) => (
        <li
          key={banner.id}
          draggable
          onDragStart={() => setDragged(i)}
          onDragOver={(event) => event.preventDefault()}
          onDrop={() => {
            if (dragged !== null) move(dragged, i);
            setDragged(null);
          }}
          className={cn(
            'flex flex-wrap items-center gap-3 rounded-lg border p-3',
            dragged === i && 'opacity-50',
          )}
        >
          <GripVertical aria-hidden className="size-4 cursor-grab text-muted-foreground" />
          <div className="relative h-16 w-28 overflow-hidden rounded bg-muted">
            <Image src={banner.imageUrl} alt="" fill sizes="112px" className="object-cover" />
          </div>
          <div className="min-w-40 flex-1">
            <Link href={`/admin/banners/${banner.id}`} className="font-medium hover:underline">
              {banner.title}
            </Link>
            <p className="text-sm text-muted-foreground">{banner.schedule}</p>
          </div>
          <StatusBadge tone={banner.status.tone}>{banner.status.label}</StatusBadge>
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Move ${banner.title} up`}
              disabled={i === 0}
              onClick={() => move(i, i - 1)}
            >
              <ArrowUp />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Move ${banner.title} down`}
              disabled={i === items.length - 1}
              onClick={() => move(i, i + 1)}
            >
              <ArrowDown />
            </Button>
          </div>
        </li>
      ))}
    </ol>
  );
}
