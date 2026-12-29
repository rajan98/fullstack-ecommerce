'use client';

/** Sidebar links with active highlighting; used by the account and admin areas. */
import {
  Boxes,
  ChartColumn,
  FileText,
  FolderTree,
  Heart,
  Images,
  LayoutDashboard,
  Mail,
  Package,
  Ruler,
  ScrollText,
  Settings,
  ShoppingBag,
  Star,
  Ticket,
  Truck,
  Undo2,
  Users,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { NavItem } from '@/core/types';
import { cn } from '@/lib/utils';

/** Icons available to module manifests (NavItem.icon). Add new names here. */
const ICONS: Record<string, LucideIcon> = {
  Boxes,
  ChartColumn,
  FileText,
  FolderTree,
  Heart,
  Images,
  LayoutDashboard,
  Mail,
  Package,
  Ruler,
  ScrollText,
  Settings,
  ShoppingBag,
  Star,
  Ticket,
  Truck,
  Undo2,
  Users,
};

type Props = {
  items: NavItem[];
  label: string;
  /** Path that is only active on an exact match (the area's home page). */
  root: string;
  className?: string;
  onNavigate?: () => void;
};

export function SideNav({ items, label, root, className, onNavigate }: Props) {
  const pathname = usePathname();

  return (
    <nav aria-label={label} className={cn('flex flex-col gap-1', className)}>
      {items.map((item) => {
        const Icon = item.icon ? ICONS[item.icon] : undefined;
        const active =
          pathname === item.href || (item.href !== root && pathname.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex items-center gap-2 rounded-md px-3 py-2 text-sm whitespace-nowrap hover:bg-muted',
              active && 'bg-muted font-medium',
            )}
          >
            {Icon && <Icon className="size-4" />}
            {item.label}
            {Boolean(item.badge) && (
              <span className="ml-auto rounded-full bg-brand-accent px-1.5 text-xs font-medium text-brand-accent-foreground">
                {item.badge}
                <span className="sr-only"> waiting</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
