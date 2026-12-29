/** Previous / next page links for any paginated list. */
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Props = {
  page: number;
  pageSize: number;
  total: number;
  href: (page: number) => string;
};

export function Pagination({ page, pageSize, total, href }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const links = [
    { label: 'Previous', to: page - 1, disabled: page <= 1 },
    { label: 'Next', to: page + 1, disabled: page >= pages },
  ];
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-4 text-sm">
      <span className="text-muted-foreground">
        {total} {total === 1 ? 'item' : 'items'} · page {page} of {pages}
      </span>
      <div className="flex gap-2">
        {links.map((link) => (
          <Button
            key={link.label}
            asChild={!link.disabled}
            variant="outline"
            size="sm"
            disabled={link.disabled}
            className={cn(link.disabled && 'pointer-events-none')}
          >
            {link.disabled ? link.label : <Link href={href(link.to)}>{link.label}</Link>}
          </Button>
        ))}
      </div>
    </nav>
  );
}
