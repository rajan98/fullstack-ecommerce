'use client';

/** Account sidebar; items come from the module registry. */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { NavItem } from '@/core/types';
import { cn } from '@/lib/utils';

export function AccountNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Account" className="flex gap-1 overflow-x-auto md:flex-col">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={pathname === item.href ? 'page' : undefined}
          className={cn(
            'rounded-md px-3 py-2 text-sm whitespace-nowrap hover:bg-muted',
            pathname === item.href && 'bg-muted font-medium',
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
