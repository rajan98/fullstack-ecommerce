/** Star rating out of 5, filled to the nearest half. Usage: <Rating value={4.3} count={12} /> */
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Rating({
  value,
  count,
  className,
}: {
  value: number;
  count?: number;
  className?: string;
}) {
  const halves = Math.round(value * 2);
  const label = `${value.toFixed(1)} out of 5 stars${count === undefined ? '' : `, ${count} ${count === 1 ? 'review' : 'reviews'}`}`;
  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      <span role="img" aria-label={label} className="inline-flex">
        {[1, 2, 3, 4, 5].map((star) => {
          const fill = halves >= star * 2 ? '100%' : halves === star * 2 - 1 ? '50%' : '0%';
          return (
            <span key={star} className="relative inline-block size-4">
              <Star aria-hidden className="size-4 text-muted-foreground" />
              <span className="absolute inset-0 overflow-hidden" style={{ width: fill }}>
                <Star aria-hidden className="size-4 fill-amber-500 text-amber-500" />
              </span>
            </span>
          );
        })}
      </span>
      {count !== undefined && (
        <span aria-hidden className="text-xs text-muted-foreground">
          ({count})
        </span>
      )}
    </span>
  );
}
