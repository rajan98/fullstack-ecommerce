/** Admin frame: top bar, module sidebar and content. */
import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { Suspense, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { config } from '@/config';
import type { NavItem } from '@/core/types';
import { AccountDropdown } from '@/modules/auth/components/AccountDropdown';
import { AdminMobileNav } from './AdminMobileNav';
import { Logo } from './Logo';
import { SideNav } from './SideNav';

type Props = { userName: string; nav: NavItem[]; children: ReactNode };

export function AdminShell({ userName, nav, children }: Props) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b bg-background px-3 md:px-6 print:hidden">
        <AdminMobileNav title={config.site.name} items={nav} />
        <Logo />
        <span className="rounded bg-muted px-2 py-0.5 text-xs font-medium">Admin</span>
        <div className="ml-auto flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link href="/">
              <ExternalLink /> View store
            </Link>
          </Button>
          <AccountDropdown name={userName} showAdmin />
        </div>
      </header>
      <div className="flex flex-1">
        <aside className="hidden w-56 shrink-0 border-r p-3 md:block print:hidden">
          <Suspense>
            <SideNav items={nav} label="Admin" root="/admin" />
          </Suspense>
        </aside>
        <main className="min-w-0 flex-1 space-y-6 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
